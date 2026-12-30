require "rubocop"
require "rubocop/rspec/support"
require_relative "../../tools/rubocop/method_verb"

RSpec.describe RuboCop::Cop::Project::MethodVerb do
  include_context "config"
  include RuboCop::RSpec::ExpectOffense

  subject(:cop) { described_class.new(config) }

  let(:cop_config) { { "Verbs" => %w[find save], "AllowedNames" => %w[show] } }

  it "rejects a method with arguments and no verb, also one that only starts like a verb" do
    [ "def saved(place); end", "def self.for_location(location); end",
      "def saver_name(place:); end", "def answers(&block); end" ].each do |code|
      expect(find_offenses(code)).to be_one, "expected an offense in: #{code}"
    end
  end

  it "accepts verbs, questions, operators, setters and the names Rails decides" do
    [ "def save!(place); end", "def find_place(name); end", "def self.save_all(places); end",
      "def up_to_date?(date); end", "def ==(other); end", "def location=(location); end",
      "def show(place); end" ].each do |code|
      expect(find_offenses(code)).to be_empty, "expected no offense in: #{code}"
    end
  end

  it "accepts a noun for a method without arguments" do
    expect(find_offenses("def answer_key; end")).to be_empty
    expect(find_offenses("def self.all_stations; end")).to be_empty
  end

  # ---- Helpers ----

  def find_offenses(code)
    inspect_source(code)
  end
end
