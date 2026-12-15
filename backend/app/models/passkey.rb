# A WebAuthn credential a person registered to sign in without a magic link.
# `external_id` is the credential id and `public_key` the COSE key, both
# base64url as the webauthn gem hands them over.
class Passkey < ApplicationRecord
  belongs_to :user

  validates :external_id, presence: true, uniqueness: true
  validates :public_key, :name, presence: true

  def as_json(*)
    { id: id, name: name, created_at: created_at, last_used_at: last_used_at }
  end
end
