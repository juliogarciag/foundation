require "rubocop"
require "rubocop/rspec/support"
require_relative "../../tools/rubocop/name_with_context"

RSpec.describe RuboCop::Cop::Project::NameWithContext do
  include_context "config"
  include RuboCop::RSpec::ExpectOffense

  subject(:cop) { described_class.new(config) }

  let(:cop_config) { { "BareWords" => %w[current key saved] } }

  it "rejects a private method of a single word, which is called without saying on what" do
    [ "def refresh; end", "def fresh?(answer); end", "def count!; end" ].each do |method|
      code = "class Cache\n  private\n\n  #{method}\nend"
      expect(find_offenses(code)).to be_one, "expected an offense in: #{code}"
    end
  end

  it "rejects a bare word wherever a name is given" do
    [ "def saved; end", "def current?; end", "def self.key; end", "key = 1", "@key = 1",
      "attr_reader :key", "def find_place(key); end", "def find_place(key: 1); end",
      "def find_place(*key); end", "case place\nin { id: key }\nend" ].each do |code|
      expect(find_offenses(code)).to be_one, "expected an offense in: #{code}"
    end
  end

  it "accepts a name that says whose it is, and a public word, which has its receiver" do
    [ "class Cache\n  def fetch; end\nend", "class Cache\n  private\n\n  def initialize; end\nend",
      "class Cache\n  private\n\n  def fresh_answer?; end\nend", "answer_key = 1",
      "attr_reader :location" ].each do |code|
      expect(find_offenses(code)).to be_empty, "expected no offense in: #{code}"
    end
  end

  # ---- Helpers ----

  def find_offenses(code)
    inspect_source(code)
  end
end
