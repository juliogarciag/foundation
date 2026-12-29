require "rubocop"

module RuboCop
  module Cop
    module Project
      # Holds AGENTS.md, "Conditions": an `if`, `unless` or ternary tests one thing.
      #
      #   # bad
      #   if reading.fresh? && reading.complete?
      #
      #   # good
      #   usable = reading.fresh? && reading.complete?
      #   if usable
      class NamedCondition < Base
        MSG = "Name a condition joined with && or ||: put it in a predicate method or a " \
              "local first, and test the name."

        def on_if(node)
          condition = unwrap_condition(node.condition)
          add_offense(node.condition) if condition.operator_keyword?
        end

        private

        def unwrap_condition(condition)
          return unwrap_condition(condition.children.first) if condition.begin_type?
          return unwrap_condition(condition.receiver) if negated_condition?(condition)

          condition
        end

        def negated_condition?(condition)
          condition.send_type? && condition.method?(:!)
        end
      end
    end
  end
end
