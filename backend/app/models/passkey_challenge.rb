# A WebAuthn challenge we issued. `consume` deletes it, so each challenge
# answers one ceremony only: a captured response can't be replayed.
class PasskeyChallenge < ApplicationRecord
  TTL = 5.minutes

  belongs_to :user, optional: true

  def self.issue!(challenge, user: nil)
    where("expires_at < ?", Time.current).delete_all
    create!(challenge: challenge, user: user, expires_at: TTL.from_now)
  end

  # true when the challenge was ours, unused and fresh (and, for a
  # registration, issued to this user). Deleting it is what makes it one-time:
  # of two racing requests, only one deletes the row.
  def self.consume(challenge, user: nil)
    return false unless challenge.is_a?(String) && challenge.present?
    where(challenge: challenge, user_id: user&.id).where("expires_at > ?", Time.current).delete_all == 1
  end
end
