# Passkeys are bound to the dashboard's origin (FRONTEND_URL): the browser
# runs the ceremony on that page, not on the API host.
WebAuthn.configure do |config|
  frontend = URI.parse(ENV.fetch("FRONTEND_URL", "http://localhost:5174"))
  config.allowed_origins = [ frontend.origin ]
  config.rp_id = frontend.host
  config.rp_name = "Messy"
end
