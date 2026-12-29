require 'digest/md5'

module Jekyll
  module CacheBust
    # Cache hashes for one render pass. Reset on each rebuild in serve mode.
    def bust_file_cache(url)
      site = @context.registers[:site]
      local_path = url[url.index('assets/')..].split(/[?#]/, 2).first
      digest = cache_digest(site, [:file, local_path]) do |hash|
        hash.update(File.binread(File.join(site.source, local_path)))
      end
      append_digest(url, digest)
    end

    def bust_css_cache(url)
      site = @context.registers[:site]
      digest = cache_digest(site, :stylesheet) do |hash|
        files = [File.join(site.source, 'assets/css/main.scss')]
        files.concat(Dir.glob(File.join(site.source, '_sass/**/*')).select { |path| File.file?(path) })
        files.sort.each do |path|
          hash.update(path.delete_prefix(site.source))
          hash.update(File.binread(path))
        end
        # main.scss interpolates this setting through Liquid.
        hash.update(site.config['max_width'].to_s)
      end
      append_digest(url, digest)
    end

    private

    def cache_digest(site, key)
      cache = site.instance_variable_get(:@cache_bust_digests)
      unless cache
        cache = {}
        site.instance_variable_set(:@cache_bust_digests, cache)
      end
      cache[key] ||= begin
        hash = Digest::MD5.new
        yield hash
        hash.hexdigest
      end
    end

    def append_digest(url, digest)
      path, fragment = url.split('#', 2)
      separator = path.include?('?') ? '&' : '?'
      "#{path}#{separator}#{digest}#{fragment ? "##{fragment}" : ''}"
    end
  end
end

Jekyll::Hooks.register :site, :pre_render do |site, _payload|
  site.instance_variable_set(:@cache_bust_digests, {})
end

Liquid::Template.register_filter(Jekyll::CacheBust)
