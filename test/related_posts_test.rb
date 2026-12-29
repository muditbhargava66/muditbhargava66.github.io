require 'minitest/autorun'

module Jekyll
  class Generator
    def self.priority(_value); end
  end
end

require_relative '../_plugins/related-posts'

class RelatedPostsTest < Minitest::Test
  Post = Struct.new(:data, :url)

  def test_ranks_shared_topics_then_recency_without_self
    posts = [
      Post.new({ 'title' => 'Newest', 'tags' => ['other'] }, '/newest'),
      Post.new({ 'title' => 'Topic', 'tags' => ['ruby'], 'categories' => ['code'] }, '/topic'),
      Post.new({ 'title' => 'Older', 'tags' => ['ruby'], 'categories' => ['code'] }, '/older'),
      Post.new({ 'title' => 'Oldest', 'tags' => ['ruby'] }, '/oldest')
    ]

    RelatedPosts.rank(posts, 2)
    assert_equal ['/older', '/oldest'], posts[1].data['related_by_topic'].map { |post| post['url'] }
    assert_equal ['/topic', '/older'], posts[3].data['related_by_topic'].map { |post| post['url'] }
    assert_equal ['/topic', '/older'], posts[0].data['related_by_topic'].map { |post| post['url'] }
  end
end
