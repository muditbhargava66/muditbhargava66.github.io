module RelatedPosts
  # Rank by shared topics, using the existing newest-first order to break ties.
  def self.rank(posts, limit)
    topics = posts.map do |post|
      Array(post.data['tags']).map { |tag| "tag:#{tag}" } +
        Array(post.data['categories']).map { |category| "category:#{category}" }
    end
    index = Hash.new { |hash, key| hash[key] = [] }
    topics.each_with_index { |terms, position| terms.uniq.each { |term| index[term] << position } }

    posts.each_with_index do |post, position|
      scores = Hash.new(0)
      topics[position].uniq.each do |term|
        index[term].each { |other| scores[other] += 1 unless other == position }
      end
      ranked = (0...posts.length).reject { |other| other == position }
      ranked.sort_by! { |other| [-scores[other], other] }
      post.data['related_by_topic'] = ranked.first(limit).map do |other|
        { 'title' => posts[other].data['title'], 'url' => posts[other].url }
      end
    end
  end

  class Generator < Jekyll::Generator
    priority :lowest

    def generate(site)
      settings = site.config['related_blog_posts']
      return unless settings && settings['enabled']

      RelatedPosts.rank(site.posts.docs, settings.fetch('max_related', 5).to_i)
    end
  end
end
