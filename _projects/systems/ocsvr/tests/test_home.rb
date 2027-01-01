require "minitest/autorun"
require "jekyll"
require "nokogiri"
require "tmpdir"
require "fileutils"
require "yaml"

# Renders the OCS VR home page on its own, under a base address like the live one.
# Run: bundle exec ruby _projects/systems/ocsvr/tests/test_home.rb
class OcsVrHomeTest < Minitest::Test
  ROOT = File.expand_path("../../../..", __dir__)
  PROJECT = File.expand_path("..", __dir__)
  BASE = "/vr-game-frontend".freeze
  HOME = YAML.load_file(File.join(PROJECT, "data/home.yml"))

  def setup
    @source = Dir.mktmpdir("ocsvr-home-")
    copy(File.join(ROOT, "index.md"), "index.md")
    copy(File.join(PROJECT, "data/home.yml"), "_data/projects/ocsvr/home.yml")
    Dir[File.join(PROJECT, "_includes/*.html")].each { |path| copy(path, "_includes/projects/ocsvr/#{File.basename(path)}") }
    FileUtils.mkdir_p(File.join(@source, "_layouts"))
    File.write(File.join(@source, "_layouts/opencs.html"), "<main>{{ content }}</main>")
    Jekyll::Site.new(Jekyll.configuration(
      "source" => @source, "destination" => File.join(@source, "_site"),
      "layouts_dir" => File.join(@source, "_layouts"),
      "config" => [], "plugins" => [], "quiet" => true, "baseurl" => BASE
    )).process
    @page = Nokogiri::HTML(File.read(File.join(@source, "_site/index.html")))
  end

  def teardown
    FileUtils.remove_entry(@source)
  end

  def copy(source, target)
    destination = File.join(@source, target)
    FileUtils.mkdir_p(File.dirname(destination))
    FileUtils.cp(source, destination)
  end

  def pictures
    [HOME["intro"], *HOME["scenes"], HOME["modes"]].map { |part| part.fetch("picture") }
  end

  def test_the_page_has_one_main_title_and_a_heading_for_every_section
    assert_equal [HOME["intro"]["title"]], @page.css('[aria-level="1"], h1').map(&:text)
    sections = HOME["scenes"].map { |scene| scene["title"] } + %w[modes missions progress team].map { |name| HOME[name]["title"] }
    assert_equal sections, @page.css("section h2").map(&:text)
  end

  def test_every_picture_is_in_the_repo_and_described
    assert_equal pictures.length, @page.css("picture img").length
    pictures.zip(@page.css("picture img")).each do |picture, img|
      assert File.file?(File.join(PROJECT, "images", picture["file"])), "missing #{picture['file']}"
      assert_equal "#{BASE}/images/projects/ocsvr/#{picture['file']}", img["src"]
      assert_operator img["alt"].length, :>, 20
    end
  end

  def test_a_moving_picture_has_a_still_for_visitors_who_want_less_motion
    pictures.each do |picture|
      next unless picture["file"].end_with?(".gif")

      assert File.file?(File.join(PROJECT, "images", picture.fetch("still"))), "missing still for #{picture['file']}"
      assert @page.at_css("source[media='(prefers-reduced-motion: reduce)'][srcset$='#{picture['still']}']")
    end
  end

  def test_only_the_first_picture_loads_straight_away
    first, *rest = @page.css("picture img")
    assert_nil first["loading"]
    assert_equal ["lazy"], rest.map { |img| img["loading"] }.uniq
  end

  def test_links_keep_the_base_address_and_lead_to_pages_that_exist
    permalinks = Dir[File.join(ROOT, "_projects/systems/{capstone/posts/**,login/pages}/*.md")].filter_map do |path|
      File.read(path)[/^permalink: *(\S+)/, 1]
    end
    links = @page.css("a").map { |link| link["href"] }
    links.reject { |href| href.include?("://") }.each do |href|
      if href.start_with?("#")
        assert @page.at_css(href), "nothing on the page is #{href}"
      else
        assert_includes permalinks, href.delete_prefix(BASE)
        assert href.start_with?(BASE), href
      end
    end
  end

  def test_the_menu_lists_only_the_capstone_page
    menu = YAML.load_file(File.join(ROOT, "_config.yml")).dig("minima", "nav_pages")
    assert_equal ["navigation/projects/capstone/capstone.md"], menu
  end

  def test_the_task_count_in_the_text_matches_the_table
    modules = HOME["missions"]["modules"]
    assert_includes HOME["missions"]["text"], "#{modules.sum { |entry| entry['tasks'] }} levels"
    assert_equal modules.length, @page.css("#in-the-game tbody tr").length
  end
end
