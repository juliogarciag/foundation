require "rubocop"

module RuboCop
  module Cop
    module Project
      # Holds AGENTS.md, "Naming": in Ruby a noun is what an object knows, and a verb is what it
      # does. A method that takes arguments is always held to a verb, except setters, operators and
      # methods ending in `?`. One without arguments can be either, and only a reviewer can tell.
      #
      #   # bad
      #   def self.for_location(location)
      #
      #   # good
      #   def self.fetch_for_location(location)
      #   def answer_key
      class MethodVerb < Base
        MSG = "`%<name>s` takes arguments and doesn't start with a verb. Rename it, or add its " \
              "verb to Verbs in .rubocop.yml."

        def on_def(node)
          method_name = node.method_name.to_s
          return if !node.arguments?
          return if node.assignment_method?
          return if allowed_name?(method_name)

          add_offense(node.loc.name, message: format(MSG, name: method_name))
        end
        alias on_defs on_def

        private

        def allowed_name?(method_name)
          is_operator = !method_name.match?(/\A[a-z_]/i)
          is_listed = cop_config["AllowedNames"].include?(method_name)
          is_operator || is_listed || method_name.end_with?("?") || verb_first?(method_name)
        end

        def verb_first?(method_name)
          cop_config["Verbs"].include?(method_name[/[a-z0-9]+/i])
        end
      end
    end
  end
end
