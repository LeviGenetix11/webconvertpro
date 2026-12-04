// Individual service-area pages: /locations/<slug>/ (template: src/locations/city.njk).
//
// Rules (references/seo.md, CLAUDE.md proof rule):
//   * WebConvertPro is a service-area business based in Ajax. Never imply an office elsewhere.
//   * Only well-established facts: region, highways, GO lines, named communities. No population
//     figures, market stats, rankings, clients or reviews.
//   * Every page gets its own intro, local context, example searches, communities and FAQs, so
//     no two pages are the same template with the city name swapped.
//   * To add a city: copy an entry, write genuinely local copy, add its slug to `nearby` on the
//     neighbouring entries, and record the keyword in content/seo/used-keywords.md.
// Keyword pattern: "digital marketing / SEO for contractors in <city>". It's distinct from
// /web-design-ajax/ ("web design ajax"), which the Ajax page links to.

const pages = [
  {
    slug: "ajax", name: "Ajax", kind: "city", region: "Durham Region", regionSlug: "durham-region",
    home: true,
    intro: "WebConvertPro is based in Ajax, so this is our own back yard. We help Ajax contractors and home improvement businesses show up when neighbours search for their services, look credible when they're compared with the competition, and turn that interest into calls.",
    context: [
      "Ajax runs from the Lake Ontario shoreline north past Highway 401, with established neighbourhoods closer to the lake and newer subdivisions to the north. That mix keeps renovation, roofing, landscaping and basement work in steady demand, and plenty of local trades competing for it.",
      "Because Ajax sits between Pickering and Whitby, many customers search the wider area too. Showing up for searches across that stretch of Durham, not just your own town, is often where the extra work comes from.",
    ],
    searches: ["basement renovation Ajax", "roofer near me (searched in Ajax)", "landscaping company Ajax ON"],
    communities: ["Pickering Village", "South Ajax by the lake", "Central Ajax", "North Ajax subdivisions"],
    faq: [
      { q: "Are you actually based in Ajax?", a: "Yes. WebConvertPro is based in Ajax, so we can meet in person if that helps, though most of the work happens by phone and video." },
      { q: "Do you build websites for Ajax businesses too?", a: "Yes. If you need a new website specifically, see our web design page for Ajax. Many Ajax businesses start with their Google Business Profile and local SEO instead." },
    ],
    extraLink: { href: "/web-design-ajax/", label: "Web design for Ajax businesses" },
    nearby: ["pickering", "whitby", "oshawa", "durham-region"],
  },
  {
    slug: "pickering", name: "Pickering", kind: "city", region: "Durham Region", regionSlug: "durham-region",
    intro: "Pickering contractors compete with businesses from both Toronto and the rest of Durham for the same customers. We help you stand out in local search, so homeowners in Pickering find you before they find someone from across the region.",
    context: [
      "Pickering stretches from Bay Ridges and the waterfront up through rural communities like Claremont and Brougham, with large new neighbourhoods growing in the north around Seaton and Duffin Heights. New construction brings demand for finishing, landscaping and upgrades. Established areas bring renovation and repair work.",
      "With Highway 401, Highway 407 and the Lakeshore East GO line running through it, Pickering is a crossroads. Customers here often see Toronto-based businesses in their results, so a strong local Google Business Profile and clear service-area pages matter.",
    ],
    searches: ["deck builder Pickering", "kitchen renovation Pickering ON", "HVAC repair near me (searched in Pickering)"],
    communities: ["Bay Ridges", "Seaton", "Duffin Heights", "Claremont", "Brougham", "Amberlea", "Liverpool"],
    faq: [
      { q: "Can a Pickering business compete with Toronto companies in Google?", a: "Often, yes, for local searches. Google weighs how relevant and close a business is to the person searching, so a complete Pickering-focused profile and website can stand out, though no one can guarantee positions." },
      { q: "Do you work with businesses in north Pickering?", a: "Yes, including Claremont, Brougham and the newer northern neighbourhoods." },
    ],
    nearby: ["ajax", "scarborough", "markham", "durham-region"],
  },
  {
    slug: "whitby", name: "Whitby", kind: "city", region: "Durham Region", regionSlug: "durham-region",
    intro: "From downtown Whitby to Brooklin, homeowners search for trusted local contractors before they call anyone. We help Whitby businesses get found in those searches and look like the obvious choice when they are.",
    context: [
      "Whitby combines the established streets around its historic downtown and Port Whitby with fast-growing neighbourhoods to the north, especially around Brooklin. Highway 412 links the 401 and 407 through the town, so customers move easily between Whitby, Ajax and Oshawa, and so do your competitors.",
      "Newer homes often need finished basements, decks, fences and landscaping. Older homes closer to the lake need renovation, roofing and updates. Clear service pages for each kind of job help Google match you to what Whitby homeowners actually search for.",
    ],
    searches: ["fence installer Whitby", "Brooklin landscaping", "bathroom renovation Whitby ON"],
    communities: ["Downtown Whitby", "Port Whitby", "Brooklin", "Williamsburg", "Rolling Acres", "Blue Grass Meadows"],
    faq: [
      { q: "Should I list Brooklin separately from Whitby?", a: "Often it's worth it. Many homeowners search for Brooklin by name. Mentioning it accurately in your Google Business Profile service areas and website helps you show up for those searches." },
      { q: "Do you meet Whitby clients in person?", a: "We're based next door in Ajax, so in-person meetings in Whitby are straightforward when they're useful." },
    ],
    nearby: ["ajax", "oshawa", "pickering", "durham-region"],
  },
  {
    slug: "oshawa", name: "Oshawa", kind: "city", region: "Durham Region", regionSlug: "durham-region",
    intro: "Oshawa is Durham Region's largest city, and its contractors compete hard for local work. We help Oshawa home improvement businesses become easier to find, more credible online and more likely to get the call.",
    context: [
      "Oshawa mixes older neighbourhoods near the downtown with newer subdivisions in the north end around communities like Windfields and Kedron, near Ontario Tech University and Durham College. That means a wide range of work, from repairs and renovations in older homes to finishing and landscaping in newer ones.",
      "Highways 401 and 407 both cross Oshawa, and it's the eastern end of the Lakeshore East GO line, so customers here often compare businesses from Whitby and Clarington too. Being clearly relevant to Oshawa searches helps you stand out from that wider pool.",
    ],
    searches: ["roof repair Oshawa", "electrician Oshawa ON", "basement waterproofing near me (searched in Oshawa)"],
    communities: ["Downtown Oshawa", "North Oshawa", "Windfields", "Kedron", "Lakeview"],
    faq: [
      { q: "Is Oshawa too competitive for a smaller contractor?", a: "Not necessarily. Many local searches are won by businesses with complete profiles, real reviews and clear service pages, not just the biggest companies. Your free Visibility Report shows where you stand." },
      { q: "Do you also cover Clarington, Courtice and Bowmanville?", a: "Yes. Clarington is part of our Durham Region service area." },
    ],
    nearby: ["whitby", "ajax", "durham-region"],
  },
  {
    slug: "scarborough", name: "Scarborough", kind: "city", region: "Toronto", regionSlug: "toronto",
    intro: "Scarborough homeowners have plenty of contractors to choose from. We help Scarborough home improvement businesses show up in local searches and look like the trustworthy choice when customers compare their options.",
    context: [
      "Scarborough, part of the City of Toronto since amalgamation, is full of established neighbourhoods, many with mid-century bungalows and side-splits. Those homes drive steady demand for renovations, basement apartments and second units, roofing, windows and HVAC upgrades.",
      "Customers here often search by neighbourhood, like Agincourt, Malvern, Guildwood or West Hill, as well as \"Scarborough\" itself. Pages and profile details that reflect the parts of Scarborough you actually serve help Google connect you with those searches.",
    ],
    searches: ["basement apartment contractor Scarborough", "roofer Agincourt", "furnace replacement Scarborough"],
    communities: ["Agincourt", "Malvern", "Guildwood", "West Hill", "Wexford", "Scarborough Village", "Birch Cliff", "Highland Creek"],
    faq: [
      { q: "Should a Scarborough business target \"Toronto\" or \"Scarborough\" searches?", a: "Usually both, but realistically. Many homeowners search for Scarborough or their neighbourhood by name, and those searches are often more winnable than broad Toronto-wide terms." },
      { q: "Do you work across the rest of Toronto too?", a: "Yes. We work with home improvement businesses across Toronto's districts." },
    ],
    nearby: ["toronto", "pickering", "markham"],
  },
  {
    slug: "toronto", name: "Toronto", kind: "city", region: "Toronto", regionSlug: "toronto",
    intro: "Toronto is the most competitive home improvement market in the GTA. We help Toronto contractors get found for the services and neighbourhoods they actually want to work in, instead of trying to win every search in the city.",
    context: [
      "From downtown and midtown out to North York, East York, York, Etobicoke and Scarborough, Toronto's housing ranges from century homes to post-war bungalows to condos. The work, and the way homeowners search for it, changes from one district to the next.",
      "Broad searches like \"contractor Toronto\" are crowded. Local searches by service and neighbourhood are usually where a smaller business can win. We focus your website, profile and content on the parts of the city and the jobs that suit your business.",
    ],
    searches: ["home renovation contractor North York", "Etobicoke roofing company", "kitchen renovation midtown Toronto"],
    communities: ["Downtown", "Midtown", "North York", "East York", "Etobicoke", "York", "Scarborough"],
    faq: [
      { q: "Can a small contractor rank in Toronto?", a: "For the right searches, often yes. Instead of competing for the broadest terms, we focus on your services in the districts and neighbourhoods you serve, where relevance matters more than size. No one can guarantee rankings." },
      { q: "Do you have an office in Toronto?", a: "No. We're based in Ajax and work with Toronto businesses remotely, and in person when that's useful." },
    ],
    nearby: ["scarborough", "vaughan", "mississauga", "greater-toronto-area"],
  },
  {
    slug: "markham", name: "Markham", kind: "city", region: "York Region", regionSlug: "york-region",
    intro: "Markham homeowners research carefully before they hire. We help Markham contractors and home improvement businesses show up in those searches with a profile and website that earn their trust.",
    context: [
      "Markham includes historic areas like Markham Village and Unionville, planned communities like Cornell, and part of Thornhill. Highways 404 and 407 and the Stouffville GO line run through it. That variety of housing means everything from heritage-sensitive renovations to finishing and landscaping in newer homes.",
      "Customers often search by community name as well as \"Markham\". Accurate service areas, project photos from the neighbourhoods you work in, and genuine reviews help you stand out in a market where homeowners compare several options.",
    ],
    searches: ["renovation contractor Unionville", "Markham landscaping company", "HVAC installation Markham ON"],
    communities: ["Markham Village", "Unionville", "Cornell", "Thornhill (Markham side)", "Milliken", "Berczy"],
    faq: [
      { q: "Do reviews matter more in Markham?", a: "Reviews matter everywhere, but in markets where homeowners compare several contractors before deciding, a steady flow of genuine, detailed reviews can make the difference. We help you ask every happy customer." },
      { q: "Do you have an office in Markham?", a: "No. We're based in Ajax and work with Markham businesses remotely, and in person when it helps." },
    ],
    nearby: ["richmond-hill", "scarborough", "pickering", "vaughan"],
  },
  {
    slug: "vaughan", name: "Vaughan", kind: "city", region: "York Region", regionSlug: "york-region",
    intro: "Vaughan has a busy, competitive home improvement market. We help Vaughan contractors get found in local searches across Woodbridge, Maple, Kleinburg and Concord, and make a strong impression when they do.",
    context: [
      "Vaughan is made up of distinct communities, including Woodbridge, Maple, Kleinburg, Concord and part of Thornhill. Highways 400, 407 and 427 cross it, and the subway now reaches Vaughan Metropolitan Centre. Homeowners often search by community name, so being relevant to each area you serve matters.",
      "With many larger and newer homes, demand runs high for renovations, custom finishing, landscaping, interlock and outdoor living projects. A strong project portfolio and clear service pages help show you're the right fit for that kind of work.",
    ],
    searches: ["interlock contractor Woodbridge", "Kleinburg landscaping", "Vaughan home renovation company"],
    communities: ["Woodbridge", "Maple", "Kleinburg", "Concord", "Thornhill (Vaughan side)", "Vellore"],
    faq: [
      { q: "Should I create pages for Woodbridge, Maple and Kleinburg?", a: "Only if you genuinely serve them and have something specific to say. A thin page that just swaps the community name won't help. We'll recommend what's worth it in your Visibility Report." },
      { q: "Do you have an office in Vaughan?", a: "No. We're based in Ajax and work with Vaughan businesses remotely, and in person when it's useful." },
    ],
    nearby: ["richmond-hill", "brampton", "toronto", "markham"],
  },
  {
    slug: "richmond-hill", name: "Richmond Hill", kind: "city", region: "York Region", regionSlug: "york-region",
    intro: "Richmond Hill homeowners have plenty of contractors to choose from along the Yonge Street corridor. We help Richmond Hill home improvement businesses get found and chosen.",
    context: [
      "Richmond Hill stretches along Yonge Street from its border with Thornhill up through Oak Ridges, between Highway 404 and the communities to the west. It mixes established neighbourhoods, like those around the Mill Pond, with newer development further north.",
      "That range of homes means demand for renovations and upgrades alongside landscaping and finishing work. Customers here frequently compare businesses from Markham and Vaughan too, so a complete, active Google Business Profile helps keep you in the running.",
    ],
    searches: ["Richmond Hill renovation company", "Oak Ridges landscaping", "roofer Richmond Hill ON"],
    communities: ["Mill Pond", "Oak Ridges", "Bayview Hill", "Elgin Mills", "Jefferson", "Richvale"],
    faq: [
      { q: "My competitors are in Markham and Vaughan. Does that matter?", a: "Yes. Homeowners often see businesses from neighbouring cities in their results. Being clearly relevant to Richmond Hill and the communities you serve helps you compete for local searches." },
      { q: "Do you have an office in Richmond Hill?", a: "No. We're based in Ajax and work with Richmond Hill businesses remotely, and in person when it helps." },
    ],
    nearby: ["markham", "vaughan", "toronto"],
  },
  {
    slug: "mississauga", name: "Mississauga", kind: "city", region: "Peel Region", regionSlug: "peel-region",
    intro: "Mississauga is a large, competitive market where homeowners search by neighbourhood as often as by city. We help Mississauga contractors get found in the parts of the city they actually serve.",
    context: [
      "Mississauga covers distinct communities, from Port Credit and Clarkson by the lake to Streetsville, Meadowvale, Erin Mills and Malton. Highways 401, 403, 410 and the QEW cross the city, and homes range from older lakeside properties to newer subdivisions.",
      "Trying to win every Mississauga search is expensive and slow. Focusing your website, profile and content on the services and communities you serve best is usually the faster route to more of the right enquiries.",
    ],
    searches: ["Port Credit renovation contractor", "Mississauga roofing company", "Erin Mills landscaping"],
    communities: ["Port Credit", "Clarkson", "Streetsville", "Meadowvale", "Erin Mills", "Malton", "Cooksville"],
    faq: [
      { q: "Mississauga is big. Where should I focus?", a: "On the communities closest to you and the jobs you want more of. Your free Visibility Report looks at where you currently show up and which areas are realistic to target first." },
      { q: "Do you have an office in Mississauga?", a: "No. We're based in Ajax and work with Mississauga businesses remotely, and in person when it's useful." },
    ],
    nearby: ["brampton", "toronto", "greater-toronto-area"],
  },
  {
    slug: "brampton", name: "Brampton", kind: "city", region: "Peel Region", regionSlug: "peel-region",
    intro: "Brampton's growth has brought a lot of home improvement work, and a lot of competition for it. We help Brampton contractors stand out in local searches and turn more of that interest into booked jobs.",
    context: [
      "Brampton includes established areas like Bramalea alongside newer communities such as Springdale, Mount Pleasant and Heart Lake. Highways 410 and 407 run through it. Newer homes create demand for basements, legal second units, decks and landscaping, and older areas need renovations and repairs.",
      "Customers often search for very specific jobs, like basement apartments or interlock driveways. Clear service pages for each of those jobs, plus a complete Google Business Profile, help Google match you to what Brampton homeowners are looking for.",
    ],
    searches: ["basement apartment contractor Brampton", "interlock driveway Brampton", "Bramalea roofer"],
    communities: ["Bramalea", "Springdale", "Mount Pleasant", "Heart Lake", "Castlemore", "Fletcher's Meadow"],
    faq: [
      { q: "Do service-specific pages really help in Brampton?", a: "Usually. When homeowners search for a specific job, a page about exactly that job, in the area you serve, gives Google a much clearer match than a general services page." },
      { q: "Do you have an office in Brampton?", a: "No. We're based in Ajax and work with Brampton businesses remotely, and in person when it helps." },
    ],
    nearby: ["mississauga", "vaughan", "greater-toronto-area"],
  },
  {
    slug: "durham-region", name: "Durham Region", kind: "region", region: "Durham Region", regionSlug: "durham-region",
    home: true,
    intro: "Durham Region is home base for WebConvertPro. We help contractors and home improvement businesses across Durham get found online, build trust and win more local work, from the lakeshore towns to the rural north.",
    context: [
      "Durham includes Ajax, Pickering, Whitby and Oshawa along Lake Ontario, Clarington to the east, and Uxbridge, Scugog and Brock to the north. The lakeshore cities are linked by Highway 401 and the Lakeshore East GO line, and Highways 407 and 412 now connect the growing communities further north.",
      "Many Durham contractors serve several towns at once. Showing Google clearly which towns you serve, with accurate service areas and genuine local content, is one of the most practical ways to win more of that regional work.",
    ],
    searches: ["contractor Durham Region", "roofing company Durham ON", "landscaper near me (searched in Durham)"],
    communities: ["Ajax", "Pickering", "Whitby", "Oshawa", "Clarington", "Uxbridge", "Scugog", "Brock"],
    faq: [
      { q: "I serve several Durham towns. How do I show up in all of them?", a: "List your real service areas in your Google Business Profile, make sure your website mentions where you work, and build genuine content for the towns that matter most. We'll recommend which to prioritise." },
      { q: "Where are you based?", a: "In Ajax, Durham Region. We work with businesses across Durham in person and remotely." },
    ],
    nearby: ["ajax", "pickering", "whitby", "oshawa"],
  },
  {
    slug: "greater-toronto-area", name: "Greater Toronto Area", inName: "the Greater Toronto Area", kind: "region", region: "Greater Toronto Area", regionSlug: null,
    intro: "We help home improvement businesses across the Greater Toronto Area get discovered by more local customers, look credible when they're compared, and turn more visitors into enquiries.",
    context: [
      "The GTA covers Toronto plus the surrounding regions of Durham, York, Peel and Halton. It's one of the most competitive home improvement markets in Canada, and customers in each part of it search differently, by city, community and service.",
      "Most contractors don't need to show up everywhere in the GTA. They need to show up where they actually work. We focus your online presence on the regions, cities and jobs that suit your business, so you're competing for searches you can realistically win.",
    ],
    searches: ["contractor near me", "home renovation company GTA", "roofing company Greater Toronto Area"],
    communities: ["Toronto", "Durham Region", "York Region", "Peel Region", "Halton Region"],
    faq: [
      { q: "Should my business target the whole GTA?", a: "Usually not. Focusing on the areas you genuinely serve tends to bring more of the right enquiries than trying to rank everywhere. Your free Visibility Report helps you decide where to focus." },
      { q: "Do you work across the whole GTA?", a: "Yes. We're based in Ajax and work with home improvement businesses across Toronto, Durham, York, Peel and Halton." },
    ],
    nearby: ["toronto", "durham-region", "mississauga", "markham"],
  },
];

export default pages;
