# Redeems a "Sign in as" link (see SignInGrant). Public: the token is the proof.
# The answer is a JWT that carries who signed in (`imp`) and ends with the
# grant's session; /users/me does not renew it.
class SignInGrantsController < ApplicationController
  def redeem
    grant = SignInGrant.redeem(params[:token])
    return render json: { error: "This link was used or has expired" }, status: :gone unless grant
    return render json: { error: "You cannot sign in as a super admin" }, status: :forbidden if grant.user.is_super_admin?

    user = grant.user
    Rails.logger.info("[SignInAs] used grant=#{grant.id} user=#{user.id} by=#{grant.granted_by.inspect} " \
                      "role=#{grant.granted_by_role.inspect}")
    token = JWT.encode({ id: user.id, imp: grant.granted_by, exp: SignInGrant::SESSION_TTL.from_now.to_i },
                       Rails.application.secret_key_base)
    account = user.member_of?(user.account) ? user.account : user.accounts.first
    render json: { token: token, user: user, account: account, signed_in_by: grant.granted_by }
  end
end
