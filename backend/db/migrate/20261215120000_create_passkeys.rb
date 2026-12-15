class CreatePasskeys < ActiveRecord::Migration[8.1]
  def change
    # A person's passkeys (WebAuthn credentials): another way to sign in
    # besides the magic link.
    create_table :passkeys do |t|
      t.references :user, null: false, foreign_key: { on_delete: :cascade }
      t.string :external_id, null: false
      t.string :public_key, null: false
      t.bigint :sign_count, null: false, default: 0
      t.string :name, null: false
      t.datetime :last_used_at
      t.timestamps
    end
    add_index :passkeys, :external_id, unique: true

    # Challenges handed to the browser, each good for one ceremony. Kept in the
    # database because the backend pods share no cache.
    create_table :passkey_challenges do |t|
      t.string :challenge, null: false
      t.references :user, foreign_key: { on_delete: :cascade }
      t.datetime :expires_at, null: false
      t.datetime :created_at, null: false
    end
    add_index :passkey_challenges, :challenge, unique: true
  end
end
