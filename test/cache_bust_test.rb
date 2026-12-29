require 'minitest/autorun'
require 'tmpdir'
require 'fileutils'

# Load the filter without requiring a full Jekyll build.
module Jekyll
  module Hooks
    def self.register(_scope, _event, &block)
      @reset = block
    end

    def self.reset(site)
      @reset.call(site, {})
    end
  end
end

module Liquid
  class Template
    def self.register_filter(_filter); end
  end
end

require_relative '../_plugins/cache-bust'

class CacheBustTest < Minitest::Test
  Site = Struct.new(:source, :config)
  Context = Struct.new(:registers)

  class Filter
    include Jekyll::CacheBust

    def initialize(site)
      @context = Context.new({ site: site })
    end
  end

  def setup
    @root = Dir.mktmpdir
    FileUtils.mkdir_p(File.join(@root, 'assets/css'))
    FileUtils.mkdir_p(File.join(@root, '_sass'))
    File.write(File.join(@root, 'assets/css/main.scss'), '@import "colors";')
    File.write(File.join(@root, '_sass/_colors.scss'), '$color: red;')
    File.write(File.join(@root, 'assets/css/example.css'), 'body {}')
    @site = Site.new(@root, { 'max_width' => '900px' })
    @filter = Filter.new(@site)
  end

  def teardown
    FileUtils.remove_entry(@root)
  end

  def test_stylesheet_changes_invalidate_on_next_render
    original = @filter.bust_css_cache('/sub/assets/css/main.css')
    File.write(File.join(@root, '_sass/_colors.scss'), '$color: blue;')
    Jekyll::Hooks.reset(@site)
    changed = @filter.bust_css_cache('/sub/assets/css/main.css')
    refute_equal original, changed
    assert_match %r{\A/sub/assets/css/main\.css\?}, changed
  end

  def test_main_stylesheet_and_config_affect_digest
    original = @filter.bust_css_cache('/assets/css/main.css')
    File.write(File.join(@root, 'assets/css/main.scss'), 'body {}')
    Jekyll::Hooks.reset(@site)
    changed = @filter.bust_css_cache('/assets/css/main.css')
    refute_equal original, changed
    @site.config['max_width'] = '1000px'
    Jekyll::Hooks.reset(@site)
    refute_equal changed, @filter.bust_css_cache('/assets/css/main.css')
  end

  def test_file_hash_uses_site_source_and_resets
    original = @filter.bust_file_cache('/sub/assets/css/example.css')
    File.write(File.join(@root, 'assets/css/example.css'), 'body { color: red; }')
    assert_equal original, @filter.bust_file_cache('/sub/assets/css/example.css')
    Jekyll::Hooks.reset(@site)
    refute_equal original, @filter.bust_file_cache('/sub/assets/css/example.css')
  end

  def test_existing_query_and_fragment_are_preserved
    assert_match %r{\A/assets/css/example\.css\?theme=light&[a-f0-9]{32}#section\z},
                 @filter.bust_file_cache('/assets/css/example.css?theme=light#section')
  end
end
