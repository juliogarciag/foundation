require "rubocop"
require "rubocop/rspec/support"
require_relative "../../tools/rubocop/named_condition"

RSpec.describe RuboCop::Cop::Project::NamedCondition do
  include_context "config"
  include RuboCop::RSpec::ExpectOffense

  subject(:cop) { described_class.new(config) }

  it "rejects joined parts in every kind of condition, also behind a negation" do
    [ "if a && b\n  c\nend", "c unless a || b", "a && b ? c : d", "c if !(a || b)" ].each do |code|
      expect(find_offenses(code)).to be_one, "expected an offense in: #{code}"
    end
  end

  it "accepts a condition that tests one thing" do
    [ "c if a", "c if a == b", "c unless a.b?", "ready = a && b\nc if ready" ].each do |code|
      expect(find_offenses(code)).to be_empty, "expected no offense in: #{code}"
    end
  end

  # ---- Helpers ----

  def find_offenses(code)
    inspect_source(code)
  end
end
