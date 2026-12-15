# Passkeys (WebAuthn): a signed-in person registers one, then signs in with it
# instead of a magic link. Each ceremony is two calls: `*_options` hands out a
# challenge, the next call answers it with what the browser's
# navigator.credentials returned (its toJSON form) plus that challenge.
class PasskeysController < ApplicationController
  before_action :authenticate_user!, except: %i[sign_in_options sign_in]
  # Someone signed in "as" this person from the Pushleft console must not
  # leave a passkey behind (it would outlive the one-hour grant) or take one away.
  before_action :refuse_signed_in_as, only: %i[options create destroy]

  def index
    render json: current_user.passkeys.order(:created_at)
  end

  def options
    options = WebAuthn::Credential.options_for_create(
      user: { id: current_user.webauthn_id, name: current_user.email, display_name: current_user.name.presence || current_user.email },
      exclude: current_user.passkeys.pluck(:external_id),
      authenticator_selection: { resident_key: "required", user_verification: "required" }
    )
    PasskeyChallenge.issue!(options.challenge, user: current_user)
    render json: options
  end

  def create
    unless PasskeyChallenge.consume(params[:challenge], user: current_user)
      return render json: { error: "This passkey request expired. Try again." }, status: :unprocessable_entity
    end

    credential = WebAuthn::Credential.from_create(params.require(:credential).to_unsafe_h)
    credential.verify(params[:challenge], user_verification: true)
    passkey = current_user.passkeys.create!(
      external_id: credential.id,
      public_key: WebAuthn.standard_encoder.encode(credential.public_key),
      sign_count: credential.sign_count,
      name: params[:name].to_s.strip.presence&.first(100) || "Passkey"
    )
    render json: passkey, status: :created
  rescue WebAuthn::Error => e
    render json: { error: "The passkey could not be verified: #{e.message}" }, status: :unprocessable_entity
  end

  def destroy
    current_user.passkeys.find(params[:id]).destroy!
    head :no_content
  end

  # Discoverable credentials: no email first, the browser lists the passkeys
  # it holds for this site.
  def sign_in_options
    options = WebAuthn::Credential.options_for_get(user_verification: "required")
    PasskeyChallenge.issue!(options.challenge)
    render json: options
  end

  def sign_in
    credential = WebAuthn::Credential.from_get(params.require(:credential).to_unsafe_h)
    passkey = Passkey.find_by(external_id: credential.id)
    return render_sign_in_failed unless passkey && PasskeyChallenge.consume(params[:challenge])

    credential.verify(params[:challenge], public_key: WebAuthn.standard_encoder.decode(passkey.public_key),
                                          sign_count: passkey.sign_count, user_verification: true)
    passkey.update!(sign_count: credential.sign_count, last_used_at: Time.current)

    user = passkey.user
    user.update_columns(last_login_at: Time.current)
    session[:user_id] = user.id
    account = user.member_of?(user.account) ? user.account : user.accounts.first
    token = JWT.encode({ id: user.id, exp: 24.hours.from_now.to_i }, Rails.application.secret_key_base)
    render json: { token: token, user: user, account: account }
  rescue WebAuthn::Error
    render_sign_in_failed
  end

  private

  def refuse_signed_in_as
    render json: { error: "You can't change passkeys while signed in as someone else" }, status: :forbidden if signed_in_by
  end

  def render_sign_in_failed
    render json: { error: "That passkey didn't work. Sign in with a magic link instead." }, status: :unauthorized
  end
end
