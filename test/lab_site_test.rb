# frozen_string_literal: true

require "minitest/autorun"
require "date"
require "tmpdir"
require "open3"
require "nokogiri"
require "pathname"
require "yaml"

class LabSiteTest < Minitest::Test
  ROOT = Pathname(__dir__).join("..").expand_path

  def source(path)
    full_path = ROOT.join(path)
    assert full_path.file?, "Expected #{path} to exist"
    full_path.read
  end

  def data(path)
    YAML.safe_load(source(path), permitted_classes: [Date], aliases: true)
  end

  def test_all_six_lab_routes_use_the_isolated_lab_layout
    routes = {
      "_pages/lab/index.html" => "/lab/",
      "_pages/lab/news.html" => "/lab/news/",
      "_pages/lab/team.html" => "/lab/team/",
      "_pages/lab/publication.html" => "/lab/publication/",
      "_pages/lab/opportunities.html" => "/lab/opportunities/",
      "_pages/lab/about.html" => "/lab/about/"
    }

    routes.each do |path, permalink|
      page = source(path)
      assert_includes page, "layout: lab"
      assert_includes page, "permalink: #{permalink}"
    end
  end

  def test_lab_layout_does_not_load_the_personal_masthead
    layout = source("_layouts/lab.html")

    assert_includes layout, 'class="lab-site"'
    assert_includes layout, "/assets/lab/lab.css"
    assert_includes layout, "include lab/header.html"
    refute_includes layout, "include masthead.html"
    refute_includes source("_layouts/default.html"), "/assets/lab/lab.css"
  end

  def test_team_contains_han_wu_and_all_phd_students
    team = data("_data/lab/team.yml")

    assert_equal "Dr Han Wu", team.fetch("lead").fetch("name")
    assert_equal "/images/Han_2026.jpg", team.fetch("lead").fetch("avatar")
    assert_equal ["Shuyan Zou", "Jiawei Wang", "Hengyang Yao", "Adethya Srinivasan"],
                 team.fetch("phd_students").map { |person| person.fetch("name") }
  end

  def test_team_cards_render_student_avatars_when_available
    team = data("_data/lab/team.yml")
    team_page = source("_pages/lab/team.html")

    team.fetch("phd_students").each do |person|
      avatar = person.fetch("avatar")
      assert ROOT.join(avatar.delete_prefix("/")).file?, "Expected #{person.fetch('name')} avatar #{avatar} to exist"
    end

    assert_includes team_page, "{% if person.avatar %}"
    assert_includes team_page, '<img class="lab-avatar" src="{{ person.avatar | relative_url }}"'
    assert_includes team_page, 'alt="Portrait of {{ person.name }}"'
    assert_includes team_page, "{% else %}"
    assert_includes team_page, "{{ person.initials }}"
  end

  def test_team_avatars_can_link_to_people_profiles
    team = data("_data/lab/team.yml")
    team_page = source("_pages/lab/team.html")

    assert_equal "https://hanwu.ac.cn/", team.fetch("lead").fetch("profile_url")

    student_links = team.fetch("phd_students").to_h { |person| [person.fetch("name"), person.fetch("profile_url", nil)] }
    assert_equal "https://www.linkedin.com/in/shuyanrocky/", student_links.fetch("Shuyan Zou")
    assert_equal "https://www.linkedin.com/in/jiawei-wang-8999b3389/", student_links.fetch("Jiawei Wang")

    assert_includes team_page, "{% if lead.profile_url %}"
    assert_includes team_page, 'href="{{ lead.profile_url }}"'
    assert_includes team_page, "{% if person.profile_url %}"
    assert_includes team_page, 'href="{{ person.profile_url }}"'
    assert_includes team_page, 'class="lab-avatar-link"'
  end

  def test_content_is_structured_and_homepage_lists_have_enough_items
    news = data("_data/lab/news.yml")
    publications = data("_data/lab/publications.yml")
    opportunities = data("_data/lab/opportunities.yml")

    assert_operator news.length, :>=, 5
    assert_operator publications.length, :>=, 5
    assert_operator opportunities.length, :>=, 1
    assert news.all? { |item| item.key?("date") && item.key?("title") && item.key?("summary") }
    assert publications.all? { |item| item.key?("year") && item.key?("title") && item.key?("authors") && item.key?("venue") }
  end

  def test_lab_news_data_carries_full_page_text_and_venue_metadata
    news = data("_data/lab/news.yml")

    assert news.all? { |item| item.key?("month") && item.key?("venue_short") && item.key?("body_html") && item.key?("image") }
    womencourage = news.find { |item| item.fetch("id") == "jiawei-wang-womencourage-2026-scholarship" }
    slaclip = news.find { |item| item.fetch("id") == "slaclip-icml-2026" }
    reliability = news.find { |item| item.fetch("id") == "adaptive-mini-batching-ieee-tr-2026" }
    assert_equal "Aug", womencourage.fetch("month")
    assert_equal "womENcourage", womencourage.fetch("venue_short")
    assert_includes womencourage.fetch("body_html"), "womENcourage 2026 Participation Scholarship"
    assert_includes womencourage.fetch("body_html"), "https://womencourage.acm.org/2026/"
    refute_includes womencourage.fetch("body_html"), "get-a-scholarship"
    ccs = news.find { |item| item.fetch("id") == "location-privacy-service-failure-ccs-2026" }
    assert_includes ccs.fetch("body_html"), "Revisit Location Privacy Protection: A Service Failure Perspective"
    assert_includes ccs.fetch("body_html"), "https://www.sigsac.org/ccs/CCS2026/index.html"
    assert_equal "/assets/lab/news/CCS-logo.png", ccs.fetch("image")
    assert_includes slaclip.fetch("body_html"), "SlaClip: Gradient Norm Slacks can be Indicator for Adaptive Clipping in DP-SGD"
    assert_includes reliability.fetch("body_html"), "https://doi.org/10.1109/TR.2026.3687124"
    assert news.all? { |item| !item.fetch("body_html").include?("My ") && !item.fetch("body_html").include?("I was") }

    fedevolve = news.find { |item| item.fetch("title").start_with?("FedEvolve") }
    gtv = news.find { |item| item.fetch("title").start_with?("Vertical federated learning") }
    tcsi = news.find { |item| item.fetch("title").include?("IEEE Transactions on Circuits and Systems I") }
    welcome = news.find { |item| item.fetch("title") == "Welcome to Jiawei Wang" }
    riscs = news.find { |item| item.fetch("title") == "Invited talk at the RISCS Cybersecurity event" }
    scholarship = news.find { |item| item.fetch("title").start_with?("Aniket Singh Scholarship") }
    assert_includes fedevolve.fetch("body_html"), '<a href="https://openreview.net/forum?id=ksau9IVXPj"><em>"FedEvolve: Evolutionary Tabular Data Synthesis in Vertical Federated Learning Systems"</em></a>'
    assert_includes gtv.fetch("body_html"), '<em>"GTV: Generating Tabular Data via Vertical Federated Learning"</em>'
    assert_includes tcsi.fetch("body_html"), '<em>"Impacts of Physical-Layer Information on Epidemic Spreading in Cyber-Physical Networked Systems"</em>'
    assert_equal "/assets/lab/news/TEAM_soton.png", welcome.fetch("image")
    assert_equal "cover", welcome.fetch("image_fit")
    assert_equal "/assets/lab/news/RISCS_talk.png", riscs.fetch("image")
    assert_equal "cover", riscs.fetch("image_fit")
    assert_equal "/assets/lab/news/TEAM_ECS.png", scholarship.fetch("image")
    assert_equal "cover", scholarship.fetch("image_fit")
  end

  def test_publications_define_month_level_dates_for_the_homepage
    publications = data("_data/lab/publications.yml")

    publications.each do |publication|
      assert_match(/\A\d{4}-\d{2}\z/, publication.fetch("date", ""), "Expected YYYY-MM date for #{publication.fetch('title')}")
    end
  end

  def test_publications_include_2026_and_missing_2025_items
    publications = data("_data/lab/publications.yml")
    titles = publications.map { |publication| publication.fetch("title") }

    assert_includes titles, "SlaClip: Gradient Norm Slacks can be Indicator for Adaptive Clipping in DP-SGD"
    assert_includes titles, "An Adaptive Mini-Batching Strategy for Reliable Streaming Data Delivery in Real-Time"
    assert_includes titles, "Peeling the Layers of Privacy-Utility Onion on Tabular Data"
    assert_includes titles, "Impacts of Physical-Layer Information on Epidemic Spreading in Cyber-Physical Networked Systems"

    slaclip = publications.find { |publication| publication.fetch("title") == "SlaClip: Gradient Norm Slacks can be Indicator for Adaptive Clipping in DP-SGD" }
    reliability = publications.find { |publication| publication.fetch("title") == "An Adaptive Mini-Batching Strategy for Reliable Streaming Data Delivery in Real-Time" }
    euromlsys = publications.find { |publication| publication.fetch("title") == "Peeling the Layers of Privacy-Utility Onion on Tabular Data" }
    tcsi = publications.find { |publication| publication.fetch("title") == "Impacts of Physical-Layer Information on Epidemic Spreading in Cyber-Physical Networked Systems" }

    assert_equal 2026, slaclip.fetch("year")
    assert_equal "2026-04", slaclip.fetch("date")
    assert_includes slaclip.fetch("tags"), "ICML 2026"
    assert_includes slaclip.fetch("tags"), "Spotlight (top 2.2%)"

    assert_equal 2026, reliability.fetch("year")
    assert_equal "2026-04", reliability.fetch("date")
    assert_includes reliability.fetch("tags"), "IEEE Transactions on Reliability"
    assert_equal "https://doi.org/10.1109/TR.2026.3687124", reliability.fetch("links").fetch("doi")

    assert_equal 2026, euromlsys.fetch("year")
    assert_equal "2026-03", euromlsys.fetch("date")
    assert_includes euromlsys.fetch("tags"), "EuroMLSys Workshop 2026"
    assert_equal "https://doi.org/10.1145/3805621.3807630", euromlsys.fetch("links").fetch("doi")

    assert_equal 2025, tcsi.fetch("year")
    assert_includes tcsi.fetch("tags"), "IEEE TCSI 2025"
    assert_equal "https://doi.org/10.1109/TCSI.2025.3550386", tcsi.fetch("links").fetch("doi")
  end

  def test_recent_publications_use_full_authors_and_actionable_links
    publications = data("_data/lab/publications.yml")
    by_title = publications.to_h { |publication| [publication.fetch("title"), publication] }

    slaclip = by_title.fetch("SlaClip: Gradient Norm Slacks can be Indicator for Adaptive Clipping in DP-SGD")
    reliability = by_title.fetch("An Adaptive Mini-Batching Strategy for Reliable Streaming Data Delivery in Real-Time")
    euromlsys = by_title.fetch("Peeling the Layers of Privacy-Utility Onion on Tabular Data")
    tcsi = by_title.fetch("Impacts of Physical-Layer Information on Epidemic Spreading in Cyber-Physical Networked Systems")

    assert_equal "Shuyan Zou, Shaowei Wang, Zhanxing Zhu, Jin Li, Changyu Dong, Vladimiro Sassone, Han Wu",
                 slaclip.fetch("authors")
    assert_equal "Han Wu, Zhihao Shang, Huaming Wu, Katinka Wolter", reliability.fetch("authors")
    assert_equal "Jiawei Wang, Zilong Zhao, Leonardo Aniello, Han Wu", euromlsys.fetch("authors")
    assert_equal "Xianglai Yuan, Yichao Yao, Han Wu, Minyu Feng", tcsi.fetch("authors")

    [slaclip, reliability, euromlsys, tcsi].each do |publication|
      refute_includes publication.fetch("authors"), "et al.", "Expected full authors for #{publication.fetch('title')}"
      assert publication.fetch("links").any?, "Expected actionable links for #{publication.fetch('title')}"
    end

    assert_equal "https://openreview.net/pdf?id=48suUeYKdb", slaclip.fetch("links").fetch("pdf")
    assert_equal "https://github.com/ZsyRock/SlaClip",
                 slaclip.fetch("links").fetch("project")
  end

  def test_recent_publications_use_paper_figures_instead_of_venue_logos
    publications = data("_data/lab/publications.yml")
    recent_titles = [
      "SlaClip: Gradient Norm Slacks can be Indicator for Adaptive Clipping in DP-SGD",
      "An Adaptive Mini-Batching Strategy for Reliable Streaming Data Delivery in Real-Time",
      "Peeling the Layers of Privacy-Utility Onion on Tabular Data",
      "Impacts of Physical-Layer Information on Epidemic Spreading in Cyber-Physical Networked Systems"
    ]
    recent = publications.select { |publication| recent_titles.include?(publication.fetch("title")) }

    refute_empty recent
    recent.each do |publication|
      image_path = publication.fetch("image")
      refute_match(/(?:ICML_logo|IEEE-RS-Logo|euromlsys-white|circuits_and_systems_i_logo)/i,
                   image_path,
                   "Expected a paper figure rather than a venue logo for #{publication.fetch('title')}")
      assert ROOT.join(image_path.delete_prefix("/")).file?, "Expected #{image_path} to exist"
    end
  end

  def test_publication_and_news_pages_only_render_items_from_2025_onward
    publication_page = source("_pages/lab/publication.html")
    news_page = source("_pages/lab/news.html")

    assert_includes publication_page, 'where_exp: "item", "item.year >= 2025"'
    assert_includes news_page, 'where_exp: "item", "item.date >= \'2025-01\'"'

    refute_includes publication_page, 'id="publication-year-2024"'
    refute_includes publication_page, 'id="publication-year-2023"'
    refute_includes news_page, "site.data.lab.news %}"
  end

  # Exercise the same Liquid includes and filters as the deployed pages.
  # Build once, without touching the developer's running preview.
  SECTIONS = %w[home news team publication opportunities about].freeze
  PATHS = SECTIONS.to_h { |key| [key, key == "home" ? "/lab/" : "/lab/#{key}/"] }.freeze

  def self.rendered_pages
    @rendered_pages ||= Dir.mktmpdir("lab-test-") do |dest|
      log, status = Open3.capture2e(
        "bundle", "exec", "jekyll", "build", "--destination", dest, chdir: ROOT.to_s
      )
      raise "Jekyll failed:\n#{log}" unless status.success?

      PATHS.merge("personal" => "/publications/").transform_values do |route|
        Nokogiri::HTML(File.read(File.join(dest, route, "index.html")))
      end
    end
  end

  def page(key)
    self.class.rendered_pages.fetch(key)
  end

  def test_styles_are_shared_but_the_scene_is_isolated
    SECTIONS.each do |section|
      styles = page(section).css('link[rel="stylesheet"]').map { |link| link["href"].split("?").first }
      mode = section == "home" ? "workshop" : "sections"
      expected = ["/assets/lab/lab.css", "/assets/lab/#{mode}.css"]
      expected << "/assets/lab/rail.css" if %w[home publication].include?(section)
      assert_equal expected, styles
      assert_equal section, page(section).at_css("body")["data-section"]
    end
    %w[sections workshop rail].each do |name|
      refute_includes source("assets/lab/#{name}.css"), ".lab-header"
    end
    refute_includes page("personal").to_html, "/assets/lab/lab.css"
  end

  def test_every_page_stays_dark_before_and_after_javascript
    SECTIONS.each do |section|
      doc = page(section)
      assert_equal "dark", doc.at_css('meta[name="color-scheme"]')["content"]
      assert_equal "#020b15", doc.at_css('meta[name="theme-color"]')["content"]
      assert_empty doc.css(".lab-theme-toggle, [data-lab-theme]")
      refute_match(/prefers-color-scheme|cyberpunkLabTheme|dataset\.labTheme/, doc.to_html)
    end
    %w[lab workshop sections].each do |sheet|
      refute_match(/prefers-color-scheme|data-lab-theme|lab-theme-toggle/, source("assets/lab/#{sheet}.css"))
    end
  end

  def test_one_navigation_and_correct_current_page_on_desktop_and_mobile
    PATHS.each do |section, path|
      header = page(section).at_css("header.lab-header")
      assert_equal "/lab/", header.at_css("a.lab-wordmark")["href"]
      assert_equal "CyberPUNK Lab", header.at_css("a.lab-wordmark").text
      %w[.lab-nav .lab-mobile-nav__menu].each do |selector|
        menu = header.at_css(selector)
        assert_equal PATHS.values, menu.css("a").map { |link| link["href"] }
        assert_equal %w[Home News Team Publications Opportunities About], menu.css("a").map(&:text)
        assert_equal [path], menu.css('a[aria-current="page"]').map { |link| link["href"] }
      end
      summary = header.at_css("details.lab-mobile-nav summary .lab-mobile-current")
      assert_equal header.at_css('.lab-nav [aria-current]').text, summary.text
    end
    css = source("assets/lab/lab.css")
    assert_match(/\.lab-header\s*\{[^}]*position:\s*sticky;[^}]*top:\s*0;/, css)
    assert_match(/@media \(max-width: 860px\).*?\.lab-nav\s*\{\s*display:\s*none/m, css)
    assert_includes source("_layouts/lab.html"), "Escape"
  end

  def test_section_titles_and_landscapes
    art = { "news" => "previews/harbour", "team" => "previews/facade-lower", "publication" => nil,
            "opportunities" => "previews/lobby", "about" => "previews/harbour" }
    art.each do |section, backdrop|
      doc = page(section)
      assert_equal 1, doc.css("h1").length
      assert_equal "#lab-content", doc.at_css("h1 a")["href"]
      assert_equal 1, doc.css("#lab-content").size
      assert doc.at_css('.lab-sill-cat[role="button"][tabindex="0"]')
      assert_equal doc.at_css(".lab-mobile-current").text, doc.at_css(".lab-page-heading h1").text
      refute_empty doc.at_css(".lab-heading-inner p").text.strip
      if backdrop
        assert_equal "/assets/lab/#{backdrop}.webp", doc.at_css(".lab-view image")["href"]
        assert ROOT.join("assets/lab/#{backdrop}.webp").file?
      else
        assert doc.at_css(".lab-view.rail-window .rail-city")
        assert doc.at_css(".rail-window .lab-passing-train .rolling-stock")
      end
      assert_empty doc.css('.lab-panorama [tabindex], .lab-panorama button')
      assert_equal 1, doc.css(".lab-heading-inner [data-publications-cat]").length
      assert_equal 2, doc.css(".lab-sill-cat .gaze").length
      assert_empty doc.css(".lab-subpage [data-publications-cat]")
    end
    assert_equal 2, page("team").css(".lab-view .figure").length
    assert_equal 3, page("about").css("#neon .letter-face").length
    assert_equal "/assets/lab/previews/studio.webp", page("about").css(".lab-view image").last["href"]
    assert_equal 3, page("opportunities").css(".lab-waterfront svg").size
    assert_equal 1, page("about").css(".lab-waterfront svg").size
    assert_empty page("home").css(".lab-page-heading")
  end

  def test_section_shortcuts_point_to_existing_entries
    %w[news team publication].each do |section|
      doc = page(section)
      links = doc.css(".lab-jumps a")
      refute_empty links
      links.each do |link|
        target = doc.at_css(link["href"])
        refute_nil target, link["href"]
        if section == "news"
          assert_equal link.text, target.at_css("time")["datetime"][0, 4]
        elsif section == "publication"
          assert_equal link.text, target.text
        end
      end
    end
  end

  def test_roof_and_about_share_the_projected_letters
    %w[home about].each do |section|
      doc = page(section)
      outlines = doc.css("#letters-cyan path, #letters-red path, #letters-ivory path")
      assert_equal 12, outlines.length
      assert_empty outlines.select { |path| path["transform"] }
      # The four PUNK caps and the L all start at the same height
      # relative to the measured edges of the sloping fascia.
      doc.css("#letters-red path, #letters-ivory path:first-child").each do |path|
        x, y = path["d"].scan(/[0-9.]+/).first(2).map(&:to_f)
        t = (x - 932) / 796
        assert_in_delta 0.232, (y - (352 - 226*t)) / (130 + 40*t), 0.0001
      end
    end
  end

  def test_reduced_motion_and_home_intro
    assert_includes source("assets/lab/lab.css"), "prefers-reduced-motion: reduce"
    %w[cyber-cat tower].each do |name|
      script = source("assets/lab/#{name}.js")
      assert_includes script, "prefers-reduced-motion"
      assert_includes script, "visibilitychange"
      assert_includes script, "cancelAnimationFrame"
    end
    night = source("assets/lab/night.js")
    assert_includes night, "prefers-reduced-motion"
    assert_includes night, "tower-frame"
    assert_includes source("assets/lab/tower.js"), "tower-frame"
    refute_includes night, "requestAnimationFrame", "The roof should follow the tower's frame clock"
    assert_includes source("_layouts/lab.html"), "cyberpunkLabVisited"
    assert_includes source("assets/lab/tower.js"), "lab-has-visited"
  end

  def test_tower_scene_and_control_labels
    home = page("home")
    %w[roof midnight neon rooftop-cat moth rain railway].each do |key|
      assert_equal 1, home.css("##{key}").size, key
    end
    assert_empty home.css("#cabin, .shaft, #stops")
    assert_empty home.css("#street, #doors, .pedestrian, #commuter")
    assert home.at_css('#railway .track-plane button#express[aria-pressed="false"] .rolling-stock')
    assert home.at_css('#railway button.rail-signal[aria-label="Call a train"]')
    assert home.at_css("#railway .track-plane + .span-steel")
    assert_equal 4, home.css(".housing .glass-reflection").size
    assert home.at_css("#tower + .lab-visitor-strip")
    assert_equal home.css(".floor footer a").map { |a| a["href"] }, home.css(".floor h2 a").map { |a| a["href"] }
    assert_equal 3, home.css("#neon .circuit").length
    assert_equal 2, home.css("#midnight .fan-control").length
    assert_equal 2, home.css(".foreground .gaze").length
    home.css('#tower [role="button"], #tower button').each do |button|
      refute_empty button["aria-label"].to_s
      assert_equal "0", button["tabindex"] unless button.name == "button"
    end
    assert_equal %w[news publication team opportunities], home.css(".floor").map { |floor| floor["id"] }
    assert_equal %w[team opportunities], home.css("#research-floor .floor").map { |floor| floor["id"] }
    assert home.at_css("#roof #news .housing .display")
    assert home.at_css("#roof #news + .foreground #rooftop-cat")
    %w[tower night].each { |name| assert home.at_css(%(script[src^="/assets/lab/#{name}.js"])) }
  end

  def test_home_displays_are_ordered_and_data_driven
    home = page("home")
    news = data("_data/lab/news.yml").group_by { |n| n.fetch("date") }.sort.reverse.flat_map(&:last).first(3)
    assert_equal news.map { |n| n.fetch("home_url") }, home.css(".lab-home-news").map { |a| a["href"] }
    assert_equal news.map { |n| n.fetch("date") }, home.css(".lab-home-news time").map { |t| t["datetime"] }
    papers = data("_data/lab/publications.yml").first(3)
    assert_equal papers.map { |p| p.fetch("title") }, home.css(".lab-home-publication > a span").map(&:text)
    assert_equal papers.map { |p| p.fetch("tags").first }, home.css(".lab-home-publication > a b").map(&:text)
    assert_equal papers.flat_map { |p| p.fetch("tags").drop(1) }, home.css(".lab-home-publication .resources strong").map(&:text)
    assert_equal data("_data/lab/opportunities.yml").size, home.css(".lab-home-opening").size
    assert_equal data("_data/lab/team.yml").fetch("lead").fetch("name"), home.at_css(".lab-name-list a span").text
    assert_equal %w[/lab/news/ /lab/publication/ /lab/team/ /lab/opportunities/], home.css(".floor footer a").map { |a| a["href"] }
  end

  def test_deep_links_have_unique_targets_below_the_sticky_header
    SECTIONS.each do |section|
      ids = page(section).css("[id]").map { |el| el["id"] }
      assert_equal ids.uniq, ids, section
    end
    page("home").css(".lab-home-news, .lab-home-publication > a, .lab-name-list > a, .lab-home-opening").each do |link|
      path, id = link["href"].split("#", 2)
      assert_match(/\A(news|publication|person|opportunity)-[a-z0-9]+(-[a-z0-9]+)*\z/, id)
      assert page(PATHS.key(path)).at_css("##{id}"), link["href"]
    end
    assert_match(/scroll-margin-block-start:\s*calc\(var\(--lab-header-height\)/, source("assets/lab/sections.css"))
  end

  def test_profile_images_and_external_links
    team = data("_data/lab/team.yml")
    people = [team.fetch("lead")] + team.fetch("phd_students") + team.fetch("research_assistants") + team.fetch("collaborators")
    people.each do |person|
      card = page("team").at_css("#person-#{person.fetch('id')}")
      assert_equal person.fetch("name"), card.at_css("h3").text
      if person["avatar"]
        assert_equal person["avatar"], card.at_css("img.lab-avatar")["src"]
        assert ROOT.join(person["avatar"].delete_prefix("/")).file?
      end
      if person["profile_url"]
        profile = card.at_css("a.lab-avatar-link")
        assert_equal person["profile_url"], profile["href"]
        assert_includes profile["rel"], "noopener"
      end
    end
  end

  def test_home_profile_previews_match_their_team_links
    home = page("home")
    team = data("_data/lab/team.yml")
    people = [team.fetch("lead")] + team.fetch("phd_students") + team.fetch("research_assistants") + team.fetch("collaborators")
    assert_equal people.size, home.css("#team .lab-projection .bio").size
    people.each do |person|
      id = person.fetch("id")
      link = home.at_css(%(.lab-name-list a[href="/lab/team/#person-#{id}"]))
      assert_equal "bio-#{id}", link["aria-describedby"]
      preview = home.at_css("#team .lab-projection #bio-#{id}")
      assert_equal person.fetch("name"), preview.at_css("b").text
      assert_includes preview.text, person["research"] || person.fetch("introduction")
      assert_equal person["avatar"], preview.at_css("img")["src"] if person["avatar"]
    end
  end

  def test_lab_images_use_small_variants_without_losing_the_originals
    %w[home news team publication].each do |section|
      page(section).css(".bio img, .lab-avatar[src], .lab-news-row__image, .lab-publication-thumb").each do |img|
        original = ROOT.join(img["src"].delete_prefix("/"))
        preview = ROOT.join("assets/lab/previews", "#{original.basename}.webp")
        next unless preview.file?
        assert_equal "/assets/lab/previews/#{preview.basename} 1x", img["srcset"]
        assert_operator preview.size, :<, original.size
      end
    end
    assert page("home").at_css("script#mapmyvisitors[async]")
  end

  def test_tower_artwork_is_split_by_viewport_and_floor
    css = source("assets/lab/workshop.css")
    art = ROOT.join("assets/lab")
    {
      "midnight" => [%w[sky-base harbour studio ledge], %w[sky-base harbour-small studio-small ledge-small]],
      "facade" => [%w[facade-upper facade-lower], %w[facade]]
    }.each do |scene, (desktop, phone)|
      sizes = (desktop | phone).to_h do |name|
        path = "previews/#{name}.webp"
        assert_includes css, "url(#{path})"
        [name, art.join(path).size]
      end
      assert_operator sizes.values_at(*desktop).sum, :<, art.join("#{scene}.webp").size
      assert_operator sizes.values_at(*phone).sum, :<, sizes.values_at(*desktop).sum
    end
    preload = page("home").css('link[rel="preload"][as="image"]')
    refute_match %r{url\([^)]*street[^)]*\.webp}, css
    assert_equal ["/assets/lab/previews/sky-base.webp"], preload.map { |link| link["href"] }
  end

  def test_wide_scenes_extend_the_background_without_loading_extra_art_on_phones
    home = source("assets/lab/workshop.css")
    sections = source("assets/lab/sections.css")
    refute_match(/#tower\s*\{[^}]*max-width:/, home)
    refute_match(/\.lab-page-heading\s*\{[^}]*max-width:/, sections)

    common = %w[previews/outskirts.webp previews/canyon.webp east-wing.svg]
    {home => common + %w[parapet.svg service-bays.svg], sections => common}.each do |css, files|
      normal, wide = css.split("@media (width > 1920px)", 2)
      refute_nil wide
      files.each do |file|
        assert ROOT.join("assets/lab", file).file?, file
        refute_includes normal, file
        assert_includes wide, "url(#{file})"
      end
    end
  end

  def test_full_news_dates_and_media
    items = data("_data/lab/news.yml").select { |item| item.fetch("date") >= "2025-01" }
    rows = page("news").css(".lab-news-row")
    assert_equal items.size, rows.size
    items.zip(rows).each do |item, row|
      assert_equal item.fetch("title"), row.at_css("h2").text
      assert_equal item.fetch("date"), row.at_css("time")["datetime"]
      assert_equal item.fetch("image"), row.at_css("img")["src"]
      assert_equal Nokogiri::HTML.fragment(item.fetch("body_html")).text.delete("🎉").strip, row.at_css("p").text.strip
    end
  end

  def test_papers_keep_their_authors_figures_tags_and_resource_links
    papers = data("_data/lab/publications.yml")
    papers.each { |item| assert ROOT.join(item.fetch("image").delete_prefix("/")).file? }
    visible = papers.select { |item| item.fetch("year") >= 2025 }
    assert_equal visible.size, page("publication").css(".lab-publication-row").size
    visible.each do |item|
      row = page("publication").at_css("#publication-#{item.fetch('id')}")
      assert_equal item.fetch("title"), row.at_css("h3").text
      assert_equal item.fetch("authors"), row.at_css("p").text
      assert_equal item.fetch("image"), row.at_css(".lab-figure-link")["href"]
      assert_equal item.fetch("image"), row.at_css("img")["src"]
      assert_equal item.fetch("tags"), row.css(".lab-publication-tag").map(&:text)
      expected = [item["report"], *item.fetch("links").values].compact
      assert_equal expected.sort, row.css(".lab-publication-links a").map { |a| a["href"] }.sort
    end
    assert_includes page("publication").at_css(".lab-publication-tag--note").text, "Spotlight"
    assert page("publication").at_css("dialog.lab-figure-dialog")
    assert_equal %w[-1 1], page("publication").css("dialog button[data-step]").map { |button| button["data-step"] }
    assert_empty page("personal").css("[data-publications-cat], .lab-figure-link, .lab-figure-dialog")
  end

  def test_openings_keep_status_deadline_and_action
    data("_data/lab/opportunities.yml").each do |item|
      card = page("opportunities").at_css("#opportunity-#{item.fetch('id')}")
      assert_equal item.fetch("title"), card.at_css("h2").text
      assert_equal item.fetch("status"), card.at_css("strong").text
      assert_equal item.fetch("deadline"), card.at_css("dd").text
      assert_equal item.fetch("url"), card.at_css("a.lab-action")["href"]
    end
  end
end
