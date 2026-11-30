class CreateSignInGrants < ActiveRecord::Migration[8.1]
  def change
    # "Sign in as" from the Pushleft console: a one-time link, and the audit
    # record of who used it for whom and why. The token digest is cleared on
    # use; the row stays.
    create_table :sign_in_grants do |t|
      t.references :user, null: false, foreign_key: { on_delete: :cascade }
      t.string :token_digest
      t.string :granted_by, null: false
      t.string :granted_by_role
      t.string :reason, null: false
      t.datetime :expires_at, null: false
      t.datetime :used_at
      t.timestamps
    end
    add_index :sign_in_grants, :token_digest, unique: true
  end
end
