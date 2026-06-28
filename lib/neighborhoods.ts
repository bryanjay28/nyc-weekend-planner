const ZIP_TO_NEIGHBORHOOD: Record<string, string> = {
  // Manhattan — Lower
  '10001': 'Chelsea', '10011': 'Chelsea', '10018': 'Chelsea',
  '10002': 'Lower East Side', '10003': 'East Village',
  '10004': 'Financial District', '10005': 'Financial District', '10006': 'Financial District',
  '10007': 'Tribeca', '10013': 'Tribeca',
  '10008': 'Financial District', '10038': 'Financial District', '10280': 'Financial District',
  '10009': 'East Village', '10010': 'Gramercy',
  '10012': 'SoHo', '10014': 'West Village',
  '10016': 'Murray Hill', '10017': 'Midtown East',
  '10019': 'Midtown West', '10020': 'Midtown West', '10036': 'Midtown West',
  '10021': 'Upper East Side', '10028': 'Upper East Side', '10065': 'Upper East Side',
  '10022': 'Midtown East', '10055': 'Midtown East',
  '10023': 'Upper West Side', '10024': 'Upper West Side', '10025': 'Upper West Side',
  '10026': 'Harlem', '10027': 'Harlem', '10030': 'Harlem', '10037': 'Harlem',
  '10029': 'East Harlem', '10035': 'East Harlem',
  '10031': 'Hamilton Heights', '10032': 'Washington Heights', '10033': 'Washington Heights',
  '10034': 'Inwood', '10040': 'Washington Heights',
  '10039': 'Harlem', '10128': 'Upper East Side',
  '10044': 'Roosevelt Island',
  '10069': 'Upper West Side', '10075': 'Upper East Side',

  // Brooklyn
  '11201': 'Brooklyn Heights', '11202': 'Brooklyn Heights',
  '11205': 'Fort Greene',
  '11206': 'Williamsburg', '11211': 'Williamsburg', '11249': 'Williamsburg',
  '11207': 'East New York', '11208': 'East New York',
  '11209': 'Bay Ridge', '11220': 'Bay Ridge',
  '11210': 'Flatbush', '11226': 'Flatbush', '11225': 'Flatbush',
  '11212': 'Brownsville',
  '11213': 'Crown Heights', '11216': 'Crown Heights/Bed-Stuy', '11238': 'Crown Heights',
  '11214': 'Bensonhurst', '11223': 'Bensonhurst',
  '11215': 'Park Slope', '11217': 'Park Slope/Fort Greene',
  '11218': 'Kensington', '11219': 'Borough Park',
  '11221': 'Bushwick', '11237': 'Bushwick',
  '11222': 'Greenpoint',
  '11224': 'Coney Island',
  '11228': 'Dyker Heights', '11229': 'Sheepshead Bay',
  '11230': 'Midwood', '11234': 'Marine Park',
  '11231': 'Carroll Gardens', '11232': 'Sunset Park',
  '11233': 'Bedford-Stuyvesant',
  '11235': 'Brighton Beach', '11236': 'Canarsie',
  '11239': 'Starrett City',

  // Queens
  '11101': 'Long Island City', '11109': 'Long Island City',
  '11102': 'Astoria', '11103': 'Astoria', '11106': 'Astoria',
  '11104': 'Sunnyside', '11377': 'Woodside',
  '11105': 'Astoria',
  '11354': 'Flushing', '11355': 'Flushing', '11358': 'Flushing',
  '11356': 'College Point', '11357': 'Whitestone',
  '11361': 'Bayside', '11364': 'Bayside',
  '11362': 'Little Neck', '11363': 'Douglaston',
  '11365': 'Fresh Meadows', '11366': 'Fresh Meadows',
  '11367': 'Kew Gardens Hills', '11374': 'Rego Park',
  '11368': 'Corona', '11369': 'Jackson Heights', '11372': 'Jackson Heights',
  '11370': 'East Elmhurst', '11371': 'East Elmhurst',
  '11373': 'Elmhurst',
  '11375': 'Forest Hills', '11379': 'Middle Village',
  '11378': 'Maspeth',
  '11385': 'Ridgewood',
  '11412': 'Jamaica', '11413': 'Jamaica', '11418': 'Jamaica',
  '11414': 'Howard Beach', '11416': 'Ozone Park',
  '11415': 'Kew Gardens',
  '11417': 'Woodhaven', '11421': 'Woodhaven',
  '11419': 'South Ozone Park', '11420': 'South Ozone Park',
  '11423': 'Hollis', '11429': 'Queens Village',
  '11432': 'Jamaica', '11433': 'Jamaica', '11434': 'Jamaica',
  '11435': 'Briarwood', '11436': 'South Ozone Park',
  '11691': 'Far Rockaway', '11692': 'Far Rockaway',
  '11693': 'Rockaway Beach', '11694': 'Rockaway Park',

  // Bronx
  '10451': 'South Bronx', '10452': 'Highbridge',
  '10453': 'Morris Heights', '10454': 'Mott Haven',
  '10455': 'Mott Haven', '10456': 'Morrisania',
  '10457': 'Tremont', '10458': 'Belmont', '10460': 'Tremont',
  '10459': 'Hunts Point',
  '10461': 'Morris Park', '10462': 'Parkchester',
  '10463': 'Kingsbridge', '10468': 'Kingsbridge',
  '10464': 'City Island', '10465': 'Throgs Neck',
  '10466': 'Wakefield', '10467': 'Norwood',
  '10469': 'Williamsbridge', '10470': 'Wakefield',
  '10471': 'Riverdale', '10473': 'Soundview',
  '10472': 'Soundview', '10474': 'Hunts Point',
  '10475': 'Co-op City',

  // Staten Island
  '10301': 'St. George', '10302': 'Port Richmond',
  '10303': 'Mariners Harbor', '10304': 'Stapleton',
  '10305': 'Rosebank', '10306': 'New Dorp',
  '10307': 'Tottenville', '10308': 'Great Kills',
  '10309': 'Charleston', '10310': 'West Brighton',
  '10312': 'Eltingville', '10314': 'Bulls Head',
};

export function zipToNeighborhood(zipcode: string | null | undefined): string | null {
  if (!zipcode) return null;
  const zip = zipcode.trim().slice(0, 5);
  return ZIP_TO_NEIGHBORHOOD[zip] ?? null;
}

export function normalizeBoro(boro: string | null | undefined): string | null {
  if (!boro) return null;
  const b = boro.trim().toUpperCase();
  const map: Record<string, string> = {
    MANHATTAN: 'Manhattan',
    BROOKLYN: 'Brooklyn',
    QUEENS: 'Queens',
    BRONX: 'Bronx',
    'STATEN ISLAND': 'Staten Island',
  };
  return map[b] ?? boro;
}
