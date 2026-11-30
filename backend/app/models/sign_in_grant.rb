# "Sign in as": an operator in the Pushleft console signs in as a person to see
# what they see. Each grant is a link that works once, within LINK_TTL, and
# starts a session of at most SESSION_TTL. The row is the audit record.
class SignInGrant < ApplicationRecord
  LINK_TTL = 60.seconds
  SESSION_TTL = 1.hour

  belongs_to :user

  # Returns [grant, token]. Only the SHA-256 of the token is stored.
  def self.issue!(user:, by:, role:, reason:)
    token = SecureRandom.urlsafe_base64(32)
    grant = create!(user: user, granted_by: by, granted_by_role: role, reason: reason,
                    token_digest: digest(token), expires_at: LINK_TTL.from_now)
    [ grant, token ]
  end

  # The grant for a token that has not been used and has not expired, now used;
  # nil otherwise. The conditional update makes two redeems of one token race
  # safely: only one of them changes the row.
  def self.redeem(token)
    return nil unless token.is_a?(String) && token.length.between?(20, 100)
    grant = find_by(token_digest: digest(token)) or return nil
    now = Time.current
    used = where(id: grant.id, token_digest: grant.token_digest, used_at: nil).where("expires_at > ?", now)
             .update_all(token_digest: nil, used_at: now, updated_at: now)
    used == 1 ? grant.reload : nil
  end

  def self.digest(token)
    Digest::SHA256.hexdigest(token)
  end
end
