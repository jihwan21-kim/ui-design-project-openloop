// Known places on and near Columbia's Morningside campus.
// A location is accepted when it contains one of these names or aliases,
// so "Butler Library, 2nd floor" and "Diana Center Café" both pass.
// Add a place here if students keep typing one that isn't listed.

export const campusPlaces = [
  // Libraries
  { name: 'Butler Library', aliases: ['Butler'] },
  { name: 'Low Library', aliases: ['Low Memorial Library', 'Low Steps'] },
  { name: 'Avery Library', aliases: ['Avery Hall', 'Avery'] },
  { name: 'Lehman Library', aliases: [] },
  { name: 'Science and Engineering Library', aliases: ['SEL'] },
  { name: 'Milstein Center', aliases: ['Milstein'] },

  // Dining and student life
  { name: 'John Jay Dining Hall', aliases: ['John Jay', 'JJ'] },
  { name: "JJ's Place", aliases: ['JJs Place', 'JJs'] },
  { name: 'Ferris Booth Commons', aliases: ['Ferris Booth', 'Ferris'] },
  { name: 'Lerner Hall', aliases: ['Lerner', 'Alfred Lerner Hall'] },
  { name: 'Diana Center', aliases: ['Diana'] },
  { name: 'Hewitt Dining Hall', aliases: ['Hewitt'] },
  { name: 'Faculty House', aliases: [] },
  { name: 'Dodge Fitness Center', aliases: ['Dodge Gym', 'Dodge'] },
  { name: 'Earl Hall', aliases: [] },
  { name: "St. Paul's Chapel", aliases: ['St Pauls Chapel', 'St. Pauls Chapel'] },

  // Academic buildings
  { name: 'Hamilton Hall', aliases: ['Hamilton'] },
  { name: 'Philosophy Hall', aliases: [] },
  { name: 'Kent Hall', aliases: [] },
  { name: 'Dodge Hall', aliases: [] },
  { name: 'Lewisohn Hall', aliases: ['Lewisohn'] },
  { name: 'Mathematics Hall', aliases: ['Math Building', 'Math Hall'] },
  { name: 'Fayerweather Hall', aliases: ['Fayerweather'] },
  { name: 'Schermerhorn Hall', aliases: ['Schermerhorn'] },
  { name: 'Havemeyer Hall', aliases: ['Havemeyer'] },
  { name: 'Chandler Hall', aliases: ['Chandler'] },
  { name: 'Pupin Hall', aliases: ['Pupin'] },
  { name: 'Mudd Building', aliases: ['Mudd', 'Seeley W. Mudd'] },
  { name: 'Schapiro CEPSR', aliases: ['CEPSR', 'Shapiro CEPSR'] },
  { name: 'Northwest Corner Building', aliases: ['Northwest Corner', 'NWC'] },
  { name: 'Uris Hall', aliases: ['Uris'] },
  { name: 'International Affairs Building', aliases: ['IAB', 'SIPA'] },
  { name: 'Pulitzer Hall', aliases: ['Journalism School'] },
  { name: 'Jerome L. Greene Hall', aliases: ['Law School', 'Greene Hall'] },
  { name: 'Barnard Hall', aliases: [] },

  // Residence halls
  { name: 'Furnald Hall', aliases: ['Furnald'] },
  { name: 'Hartley Hall', aliases: ['Hartley'] },
  { name: 'Wallach Hall', aliases: ['Wallach'] },
  { name: 'Carman Hall', aliases: ['Carman'] },
  { name: 'Wien Hall', aliases: ['Wien'] },
  { name: 'East Campus', aliases: [] },
  { name: 'Schapiro Hall', aliases: [] },
  { name: 'McBain Hall', aliases: ['McBain'] },
  { name: 'Broadway Hall', aliases: [] },

  // Outdoor spots
  { name: 'College Walk', aliases: [] },
  { name: 'Low Plaza', aliases: [] },
  { name: 'South Lawn', aliases: ['Butler Lawn'] },
  { name: 'Van Am Quad', aliases: ['Van Am Quadrangle'] },
  { name: 'Riverside Park', aliases: [] },
  { name: 'Morningside Park', aliases: [] },
];

// Names shown as suggestions under the location input.
export const campusPlaceNames = campusPlaces.map((place) => place.name);

function normalize(text) {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // é -> e
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Returns the matching place, or null when no known building name appears.
// Short aliases (like "JJ" or "EC") must match a whole word.
export function matchCampusPlace(location) {
  const text = ' ' + normalize(location) + ' ';
  if (!text.trim()) return null;
  for (const place of campusPlaces) {
    for (const label of [place.name, ...place.aliases]) {
      const key = normalize(label);
      if (key && text.includes(' ' + key + ' ')) return place;
    }
  }
  return null;
}
