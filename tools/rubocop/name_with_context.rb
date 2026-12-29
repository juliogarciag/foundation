require "rubocop"

module RuboCop
  module Cop
    module Project
      # Holds AGENTS.md, "Naming": a name says whose it is. A private method is called without
      # saying on what, so a single word like `refresh` or `fresh?` says too little there. Some
      # words say too little for anything, and BareWords in .rubocop.yml lists them.
      #
      #   # bad
      #   key = "prices/#{product.id}"
      #
      #   # good
      #   price_key = "prices/#{product.id}"
      class NameWithContext < Base
        include VisibilityHelp

        MSG = "Say whose or what this is: `%<name>s` needs its context to be understood."
        ATTRIBUTE_METHODS = %i[attr_reader attr_writer attr_accessor].freeze

        def on_def(node)
          method_name = node.method_name.to_s
          # Ruby makes `initialize` private by itself, and calls it for us.
          is_ours = method_name != "initialize"
          is_single_word = method_name.match?(/\A[a-z]+[?!]?\z/)
          has_no_context = is_ours && is_single_word && node_visibility(node) == :private
          return report_name(node.loc.name, method_name) if has_no_context

          check_bare_word(node.loc.name, method_name)
        end

        def on_defs(node)
          check_bare_word(node.loc.name, node.method_name.to_s)
        end

        def on_lvasgn(node)
          check_bare_word(node.loc.name, node.children.first.to_s)
        end
        alias on_ivasgn on_lvasgn
        alias on_arg on_lvasgn
        alias on_optarg on_lvasgn
        alias on_kwarg on_lvasgn
        alias on_kwoptarg on_lvasgn
        alias on_restarg on_lvasgn
        alias on_kwrestarg on_lvasgn
        alias on_blockarg on_lvasgn
        alias on_match_var on_lvasgn

        def on_send(node)
          return if !ATTRIBUTE_METHODS.include?(node.method_name)

          node.arguments.select(&:sym_type?).each do |argument|
            check_bare_word(argument, argument.value.to_s)
          end
        end

        private

        def check_bare_word(location, name)
          is_bare = cop_config["BareWords"].include?(name.delete("@?!="))
          report_name(location, name) if is_bare
        end

        def report_name(location, name)
          add_offense(location, message: format(MSG, name:))
        end
      end
    end
  end
end
