# Run with the same gems as the site: ruby .github/scripts/check_ical.rb
# Builds fixtures offline through Jekyll and checks RFC 5545 serialization.
require 'jekyll'
require 'tmpdir'
require 'date'

def assert(condition, message)
  raise message unless condition
end

root = File.expand_path('../..', __dir__)
name = "測試資安, 研討會; C:\\Research 🛡"
description = "第一行, 分號; 目錄 C:\\Research\r\n第二行\r第三行\n" + '研究🛡' * 35
fixtures = [
  {
    'name' => name, 'year' => 2031, 'date' => 'January 2031',
    'description' => description, 'comment' => "官方提醒\n請先報名",
    'place' => 'Taipei, Taiwan', 'link' => 'https://example.org/event',
    'deadline' => ['%y-01-15 23:59', '%Y-12-10 17:00', 'TBA'],
    'deadline_labels' => ['早鳥徵稿截止', '正式徵稿截止', '待公布'],
    'timezone' => 'Asia/Taipei', 'tags' => ['EDU', 'ONSITE']
  },
  {
    'name' => '線上測試', 'year' => 2031, 'description' => '線上活動',
    'place' => 'Online', 'link' => 'https://example.org/online',
    'deadline' => ['2030-12-01 12:00'], 'timezone' => 'Asia/Taipei',
    'tags' => ['EDU', 'ONLINE']
  }
]

Dir.mktmpdir('deadlines-ical-test-') do |output|
  config = Jekyll.configuration('source' => root, 'destination' => output, 'quiet' => true)
  site = Jekyll::Site.new(config)
  site.reset
  site.read
  site.data['conferences'] = fixtures
  site.generate
  site.render
  site.write

  calendars = {}
  %w[all online onsite].each do |kind|
    raw = File.binread(File.join(output, "ical/deadlines-#{kind}.ical")).force_encoding('UTF-8')
    assert(raw.valid_encoding?, "#{kind}: invalid UTF-8")
    assert(!raw.gsub("\r\n", '').match?(/[\r\n]/), "#{kind}: bare CR or LF")
    assert(raw.end_with?("\r\n"), "#{kind}: missing final CRLF")
    raw.split("\r\n").each do |line|
      assert(line.bytesize <= 75, "#{kind}: physical line exceeds 75 octets")
      assert(line.valid_encoding?, "#{kind}: folding split a UTF-8 character")
    end
    unfolded = raw.gsub(/\r\n[ \t]/, '')
    assert(unfolded.start_with?("BEGIN:VCALENDAR\r\n"), "#{kind}: leading output before VCALENDAR")
    assert(unfolded.end_with?("END:VCALENDAR\r\n"), "#{kind}: invalid calendar end")
    assert(!unfolded.include?('TBA'), "#{kind}: TBA emitted as an event")
    calendars[kind] = unfolded
  end

  all = calendars.fetch('all')
  assert(all.scan('BEGIN:VEVENT').size == 3, 'Wrong event count')
  assert(calendars.fetch('online').scan('BEGIN:VEVENT').size == 1, 'Online filter failed')
  assert(calendars.fetch('onsite').scan('BEGIN:VEVENT').size == 2, 'Onsite filter failed')
  assert(all.include?('DTSTART;TZID=Asia/Taipei:20310115T235900'), '%y must use event year, not build year')
  assert(all.include?('DTSTART;TZID=Asia/Taipei:20301210T170000'), '%Y must use previous event year')
  assert(all.include?('LOCATION:Taipei\\, Taiwan'), 'LOCATION comma was not escaped')

  summary = all.lines.find { |line| line.start_with?('SUMMARY:測試') }.strip
  assert(summary.include?('資安\\, 研討會\\; C:\\\\Research 🛡'), 'SUMMARY TEXT escaping failed')
  assert(summary.end_with?('早鳥徵稿截止 (1/3)'), 'Deadline label was lost')
  encoded_description = all.lines.find { |line| line.start_with?('DESCRIPTION:測試') }.strip
  # Unescape in one pass so literal backslash+n cannot become a newline.
  decoded_description = encoded_description.sub('DESCRIPTION:', '').gsub(/\\([nN,;\\])/) do
    escaped = Regexp.last_match(1)
    %w[n N].include?(escaped) ? "\n" : escaped
  end
  expected = "#{name} 2031｜January 2031｜Taipei, Taiwan\n#{description.gsub(/\r\n?/, "\n")}\n官方提醒\n請先報名\nhttps://example.org/event"
  assert(decoded_description == expected, 'DESCRIPTION did not survive escaping and folding')
  puts 'PASS: iCal year templates, TEXT round trip, CRLF, UTF-8 folding, labels, TBA and calendar filters'
end
