# Cloudflare Turnstile check for the public forms that create something
# (signup, contact/enterprise/waitlist). The browser sends the widget's token
# as `turnstile_token`; we ask Cloudflare whether it is real before acting.
module TurnstileVerification
  VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify".freeze
  FAILED_MESSAGE = "Captcha verification failed. Please reload the page and try again.".freeze

  private

  # No-op unless TURNSTILE_SECRET_KEY is set (dev, previews, self-hosts without
  # Turnstile). Fails closed on Cloudflare errors: better to briefly block a
  # form than let bots through.
  def turnstile_valid?
    secret = ENV["TURNSTILE_SECRET_KEY"]
    return true if secret.blank?

    token = params[:turnstile_token].to_s
    return false if token.blank?

    res = Net::HTTP.post_form(URI(VERIFY_URL), secret: secret, response: token, remoteip: request.remote_ip)
    JSON.parse(res.body)["success"] == true
  rescue StandardError => e
    Rails.logger.error("Turnstile verification error: #{e.message}")
    false
  end
end
