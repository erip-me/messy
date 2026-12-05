require "test_helper"

class SentryScrubTest < ActiveSupport::TestCase
  test "filters token path segments and query values" do
    token = "a" * 64
    assert_equal "https://api.shipyard.test/track/[filtered].png", SentryScrub.url("https://api.shipyard.test/track/#{token}.png")
    assert_equal "https://api.shipyard.test/campaign_track/[filtered]/click?[filtered]",
                 SentryScrub.url("https://api.shipyard.test/campaign_track/#{token}/click?url=https://x.test")
    assert_equal "https://api.shipyard.test/messages/42", SentryScrub.url("https://api.shipyard.test/messages/42")
  end
end
