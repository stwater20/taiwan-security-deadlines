#!/usr/bin/env ruby
# Usage: ruby .github/scripts/check_site.rb BUILD_DIR
# Run immediately after Jekyll builds. CHECK_TIME may override the build timestamp.
require 'yaml'
require 'date'
require 'time'
require 'json'
require 'uri'
require 'cgi'
require 'pathname'
require 'rexml/document'

ROOT = File.expand_path('../..', __dir__)
BUILD = File.expand_path(ARGV.fetch(0) { abort 'Usage: ruby .github/scripts/check_site.rb BUILD_DIR' })
ERRORS = []

def check(condition, message)
  ERRORS << message unless condition
  condition
end

def yaml(path)
  YAML.safe_load(File.read(path), permitted_classes: [Date, Time], aliases: false)
end

def front_matter(path)
  match = File.read(path).match(/\A---\s*\n(.*?)\n---/m)
  match ? YAML.safe_load(match[1], permitted_classes: [Date, Time], aliases: false) : {}
end

def nonempty_string?(value)
  value.is_a?(String) && !value.strip.empty?
end

def valid_url?(value)
  return false unless nonempty_string?(value)
  uri = URI.parse(value)
  %w[http https].include?(uri.scheme) && nonempty_string?(uri.host)
rescue URI::InvalidURIError
  false
end

def iso_date(value)
  raw = value.to_s
  raise ArgumentError, 'expected YYYY-MM-DD' unless raw.match?(/\A\d{4}-\d{2}-\d{2}\z/)
  Date.iso8601(raw)
end

def deadline_time(raw, year, timezone)
  raw = raw.gsub('%y', year.to_s).gsub('%Y', (year - 1).to_s)
  match = raw.match(/\A(\d{4})-(\d{1,2})-(\d{1,2}) (\d{2}):(\d{2})\z/)
  raise ArgumentError, 'expected YYYY-MM-DD HH:MM or TBA' unless match
  parts = match.captures.map(&:to_i)
  Date.new(*parts.first(3))
  raise ArgumentError, 'invalid hour or minute' unless parts[3] < 24 && parts[4] < 60
  raise ArgumentError, 'unknown IANA timezone' unless timezone.match?(/\A[A-Za-z0-9_+\/-]+\z/) && File.file?(File.join('/usr/share/zoneinfo', timezone))
  previous_tz = ENV['TZ']
  begin
    ENV['TZ'] = timezone
    Time.local(*parts)
  ensure
    previous_tz ? ENV['TZ'] = previous_tz : ENV.delete('TZ')
  end
end

# The generated templates use explicit closing tags. Tokenize tags and attributes
# while treating scripts as raw text, so JSON strings containing '<' stay intact.
Node = Struct.new(:tag, :attrs, :parent, :content) do
  def ancestor?(tag_name, id = nil)
    node = parent
    while node
      return true if node.tag == tag_name && (!id || node.attrs['id'] == id)
      node = node.parent
    end
    false
  end
end

VOID_TAGS = %w[area base br col embed hr img input link meta param source track wbr].freeze

def html_nodes(html)
  nodes = []
  stack = []
  html.scan(/<!--.*?-->|<![^>]*>|<script\b(?:[^>"']|"[^"]*"|'[^']*')*>.*?<\/script\s*>|<(?:[^>"']|"[^"]*"|'[^']*')+>/mi).each do |token|
    next if token.start_with?('<!')
    if (closing = token.match(/\A<\/\s*([\w:-]+)/))
      index = stack.rindex { |node| node.tag == closing[1].downcase }
      stack.slice!(index..-1) if index
      next
    end
    opening = token.match(/\A<\s*([\w:-]+)((?:[^>"']|"[^"]*"|'[^']*')*)>/m)
    next unless opening
    tag = opening[1].downcase
    attrs = {}
    opening[2].scan(/([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/) do |key, double, single, bare|
      attrs[key.downcase] = CGI.unescapeHTML(double || single || bare || '')
    end
    content = tag == 'script' ? token[opening[0].length..-1].sub(/<\/script\s*>\z/i, '') : nil
    node = Node.new(tag, attrs, stack.last, content)
    nodes << node
    stack << node unless VOID_TAGS.include?(tag) || tag == 'script' || token.match?(/\/\s*>\z/)
  end
  nodes
end

config = yaml(File.join(ROOT, '_config.yml'))
origin = config.fetch('url').sub(%r{/$}, '')
baseurl = config.fetch('baseurl', '').sub(%r{/$}, '')
site_base = origin + baseurl
series = Dir[File.join(ROOT, '_series/*.md')].map { |path| front_matter(path)['key'] }
check(series.all? { |key| nonempty_string?(key) } && series.uniq.size == series.size, 'Series pages need unique, nonempty keys')
events = yaml(File.join(ROOT, '_data/conferences.yml'))
abort 'conferences.yml must contain a nonempty array' unless events.is_a?(Array) && !events.empty?
identities = []
events.each_with_index do |event, index|
  label = "Event #{index + 1} (#{event.is_a?(Hash) ? event['name'] : 'invalid'})"
  next unless check(event.is_a?(Hash), "#{label}: must be a mapping")
  check(nonempty_string?(event['name']), "#{label}: name is required")
  valid_year = check(event['year'].is_a?(Integer) && event['year'].between?(2000, 2100), "#{label}: year must be an integer between 2000 and 2100")
  check(valid_url?(event['link']), "#{label}: link must be an HTTP(S) URL")
  check(valid_url?(event['source']), "#{label}: invalid source URL") if event.key?('source')
  check(series.include?(event['series']), "#{label}: unknown series #{event['series']}") if event.key?('series')
  identities << [event['name'], event['year']]
  dates = {}
  %w[start end verified].each do |key|
    next unless event.key?(key)
    begin
      dates[key] = iso_date(event[key])
    rescue ArgumentError => error
      check(false, "#{label}: #{key}: #{error.message}")
    end
  end
  check(dates['end'] >= dates['start'], "#{label}: end precedes start") if dates['start'] && dates['end']
  deadlines = event['deadline']
  next unless check(deadlines.is_a?(Array) && !deadlines.empty?, "#{label}: deadline must be a nonempty array")
  if event.key?('deadline_labels')
    labels = event['deadline_labels']
    check(labels.is_a?(Array) && labels.length == deadlines.length && labels.all? { |value| nonempty_string?(value) }, "#{label}: deadline_labels must match deadlines and contain nonempty strings")
  end
  deadlines.each do |raw|
    next unless check(nonempty_string?(raw), "#{label}: deadlines must be quoted strings")
    next if raw == 'TBA' || !valid_year
    begin
      deadline_time(raw, event['year'], event['timezone'] || 'Etc/GMT+12')
    rescue ArgumentError => error
      check(false, "#{label}: deadline #{raw.inspect}: #{error.message}")
    end
  end
end
check(identities.uniq.size == identities.size, 'Duplicate event name/year records')

files = Dir[File.join(BUILD, '**/*.html')]
abort "No HTML files in #{BUILD}; build the site first" if files.empty?
json_count = 0
card_count = 0
canonical_urls = []
files.each do |path|
  relative = Pathname.new(path).relative_path_from(Pathname.new(BUILD)).to_s
  route = '/' + relative.sub(%r{(?:^|/)index\.html$}) { |match| match.start_with?('/') ? '/' : '' }
  html = File.read(path)
  nodes = html_nodes(html)
  check(nodes.count { |node| node.tag == 'h1' } == 1, "#{relative}: expected exactly one H1")
  check(nodes.any? { |node| node.tag == 'meta' && node.attrs['name'] == 'description' && nonempty_string?(node.attrs['content']) }, "#{relative}: missing description")
  canonical = nodes.select { |node| node.tag == 'link' && node.attrs['rel'].to_s.split.include?('canonical') }
  expected = site_base + route
  check(canonical.size == 1 && canonical.first.attrs['href'] == expected, "#{relative}: canonical must be #{expected}")
  canonical_urls << expected unless nodes.any? { |node| node.tag == 'meta' && node.attrs['name'] == 'robots' && node.attrs['content'].to_s.include?('noindex') }
  ids = nodes.map { |node| node.attrs['id'] }.compact
  check(ids.uniq.size == ids.size, "#{relative}: duplicate HTML IDs")
  nodes.select { |node| node.tag == 'script' && node.attrs['type'] == 'application/ld+json' }.each do |node|
    begin
      value = JSON.parse(node.content)
      check(value.is_a?(Hash) || value.is_a?(Array), "#{relative}: JSON-LD must be an object or array")
      json_count += 1
    rescue JSON::ParserError => error
      check(false, "#{relative}: invalid JSON-LD: #{error.message}")
    end
  end
  nodes.select { |node| node.tag == 'a' && nonempty_string?(node.attrs['href']) }.each do |node|
    href = node.attrs['href']
    next if href.start_with?('#') || href.match?(/\A(?:mailto|tel|webcal|javascript):/i)
    begin
      uri = URI.join(expected, URI::DEFAULT_PARSER.escape(href))
      next unless uri.host == URI.parse(origin).host
      local_path = URI::DEFAULT_PARSER.unescape(uri.path)
      next unless baseurl.empty? || local_path == baseurl || local_path.start_with?(baseurl + '/')
      local_path = local_path.delete_prefix(baseurl)
      destination = File.expand_path(local_path.sub(%r{\A/}, ''), BUILD)
      destination = File.join(destination, 'index.html') if File.directory?(destination)
      check(destination.start_with?(BUILD + '/') && File.file?(destination), "#{relative}: broken internal link #{href}")
    rescue URI::InvalidURIError => error
      check(false, "#{relative}: invalid link #{href}: #{error.message}")
    end
  end
  cards = nodes.select { |node| node.tag == 'article' && node.attrs['class'].to_s.split.include?('card') }
  next if cards.empty?
  build_date = nodes.find { |node| node.tag == 'time' && node.ancestor?('footer') && node.attrs['datetime'].to_s.include?('T') }
  begin
    built_at = Time.iso8601(ENV['CHECK_TIME'] || build_date&.attrs&.fetch('datetime') || '')
  rescue ArgumentError
    check(false, "#{relative}: missing build datetime in footer (or set CHECK_TIME)")
    next
  end
  cards.each do |node|
    card_count += 1
    raw = node.attrs['data-deadline']
    begin
      status = raw == 'TBA' ? 'tba' : (deadline_time(raw, built_at.year, node.attrs['data-tz'] || 'Etc/GMT+12') > built_at ? 'open' : 'past')
      check(node.ancestor?('div', "list-#{status}"), "#{relative}: #{node.attrs['id']} must be in list-#{status} in source HTML")
    rescue ArgumentError, NoMethodError => error
      check(false, "#{relative}: invalid rendered deadline: #{error.message}")
    end
  end
  if relative == 'index.html'
    check(cards.size == events.sum { |event| event.is_a?(Hash) && event['deadline'].is_a?(Array) ? event['deadline'].size : 0 }, 'Homepage must render every deadline exactly once')
  end
end

begin
  sitemap = REXML::Document.new(File.read(File.join(BUILD, 'sitemap.xml')))
  sitemap_urls = REXML::XPath.match(sitemap, '//*[local-name()="loc"]').map(&:text)
  canonical_urls.each { |url| check(sitemap_urls.include?(url), "Missing indexable page in sitemap: #{url}") }
  %w[/getting-started/ /share/].each do |route|
    check(sitemap_urls.include?(site_base + route), "Missing new page in sitemap: #{route}")
  end
  check(!sitemap_urls.include?(site_base + '/404.html'), '404 page must not appear in sitemap')
rescue Errno::ENOENT, REXML::ParseException => error
  check(false, "Sitemap: #{error.message}")
end

if ERRORS.empty?
  puts "PASS: #{events.size} events, #{files.size} pages, #{json_count} JSON-LD blocks, #{card_count} classified cards; metadata, links and sitemap are valid"
else
  warn ERRORS.map { |message| "FAIL: #{message}" }.join("\n")
  abort "#{ERRORS.size} site validation error(s)"
end
