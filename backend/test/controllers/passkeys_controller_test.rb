require "test_helper"
require "webauthn/fake_client"

class PasskeysControllerTest < ActionDispatch::IntegrationTest
  setup do
    @user = users(:admin)
    @client = WebAuthn::FakeClient.new(WebAuthn.configuration.allowed_origins.first)
  end

  def register!(user = @user)
    post "/passkeys/options", headers: auth_headers(user), as: :json
    challenge = response.parsed_body["challenge"]
    post "/passkeys", headers: auth_headers(user), as: :json,
         params: { challenge: challenge, name: "Laptop", credential: @client.create(challenge: challenge, user_verified: true) }
  end

  def sign_in_options
    post "/passkeys/sign_in_options", as: :json
    response.parsed_body["challenge"]
  end

  test "register, list, sign in, delete" do
    register!
    assert_response :created
    assert_equal ["Laptop"], @user.passkeys.pluck(:name)

    get "/passkeys", headers: auth_headers(@user)
    assert_equal "Laptop", response.parsed_body.first["name"]
    assert_nil response.parsed_body.first["public_key"]

    challenge = sign_in_options
    post "/passkeys/sign_in", as: :json,
         params: { challenge: challenge, credential: @client.get(challenge: challenge, user_verified: true) }
    assert_response :success
    assert_equal @user.id, response.parsed_body["user"]["id"]
    assert response.parsed_body["token"].present?
    assert @user.passkeys.first.last_used_at

    delete "/passkeys/#{@user.passkeys.first.id}", headers: auth_headers(@user)
    assert_response :no_content
    assert_empty @user.passkeys.reload
  end

  test "a challenge answers one sign-in only" do
    register!
    challenge = sign_in_options
    params = { challenge: challenge, credential: @client.get(challenge: challenge, user_verified: true) }
    post "/passkeys/sign_in", as: :json, params: params
    assert_response :success
    post "/passkeys/sign_in", as: :json, params: params
    assert_response :unauthorized
  end

  test "a challenge we never issued is refused" do
    register!
    challenge = WebAuthn::Credential.options_for_get.challenge
    post "/passkeys/sign_in", as: :json,
         params: { challenge: challenge, credential: @client.get(challenge: challenge, user_verified: true) }
    assert_response :unauthorized
  end

  test "an unknown passkey is refused" do
    other = WebAuthn::FakeClient.new(WebAuthn.configuration.allowed_origins.first)
    other.create(challenge: WebAuthn::Credential.options_for_get.challenge)
    challenge = sign_in_options
    post "/passkeys/sign_in", as: :json,
         params: { challenge: challenge, credential: other.get(challenge: challenge, user_verified: true) }
    assert_response :unauthorized
  end

  test "registration needs a challenge issued to the same user" do
    post "/passkeys/options", headers: auth_headers(users(:regular)), as: :json
    challenge = response.parsed_body["challenge"]
    post "/passkeys", headers: auth_headers(@user), as: :json,
         params: { challenge: challenge, credential: @client.create(challenge: challenge, user_verified: true) }
    assert_response :unprocessable_entity
    assert_empty @user.passkeys
  end

  test "someone else's passkey can't be deleted" do
    register!
    delete "/passkeys/#{@user.passkeys.first.id}", headers: auth_headers(users(:regular))
    assert_response :not_found
  end

  test "managing passkeys needs a signed-in user" do
    post "/passkeys/options", as: :json
    assert_response :unauthorized
  end

  test "no passkey can be added while signed in as someone else" do
    token = JWT.encode({ id: users(:regular).id, imp: "operator", exp: 1.hour.from_now.to_i }, Rails.application.secret_key_base)
    post "/passkeys/options", headers: { "Authorization" => "Bearer #{token}" }, as: :json
    assert_response :forbidden
  end

  test "a passkey without user verification can't sign in" do
    register!
    challenge = sign_in_options
    post "/passkeys/sign_in", as: :json,
         params: { challenge: challenge, credential: @client.get(challenge: challenge, user_verified: false) }
    assert_response :unauthorized
  end

  test "no passkey can be removed while signed in as someone else" do
    register!(users(:regular))
    token = JWT.encode({ id: users(:regular).id, imp: "operator", exp: 1.hour.from_now.to_i }, Rails.application.secret_key_base)
    delete "/passkeys/#{users(:regular).passkeys.first.id}", headers: { "Authorization" => "Bearer #{token}" }
    assert_response :forbidden
  end
end
