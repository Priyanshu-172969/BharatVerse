export type PublicationStatus = 'draft' | 'published' | 'archived';

export interface ArticleFootnote {
  ref: string;
  text: string;
}

export interface ArticleSection {
  id: string;
  title: string;
  paragraphs: string[];
  footnotes?: ArticleFootnote[];
}

export interface ArticleBody {
  sections?: ArticleSection[];
}

export interface RippleStage {
  title: string;
  description: string;
  connectedEvents?: string[];
}

export interface ConnectedEntity {
  type: 'personality' | 'dynasty' | 'event' | 'civilization' | 'place' | 'era' | 'source';
  id?: string;
  slug?: string;
  name: string;
  relation: string;
  link?: string;
}

export interface EraRow {
  id: string;
  slug: string;
  name: string;
  start_year: number;
  end_year: number;
  date_display: string;
  is_approximate: boolean;
  summary: string;
  overview: string | null;
  display_order: number;
  status: PublicationStatus;
}

export interface CivilizationRow {
  id: string;
  slug: string | null;
  name: string;
  period: string;
  start_year: number | null;
  end_year: number | null;
  date_precision: string | null;
  description: string;
  article_count: number;
  image_url: string | null;
  era_id: string | null;
  featured: boolean;
  status: PublicationStatus;
}

export interface DynastyRow {
  id: string;
  slug: string | null;
  name: string;
  period: string;
  start_year: number | null;
  end_year: number | null;
  date_precision: string | null;
  is_approximate: boolean | null;
  founder: string | null;
  capital: string | null;
  region: string | null;
  overview: string | null;
  notable_rulers: string[] | null;
  civilization_id: string | null;
  era_id: string | null;
  image_url: string | null;
  featured: boolean | null;
  status: PublicationStatus;
}

export interface PersonalityRow {
  id: string;
  slug: string | null;
  name: string;
  alternate_names: string[] | null;
  title: string | null;
  gender: string | null;
  role: string | null;
  era: string | null;
  legacy: string | null;
  civilization_id: string | null;
  civilization: string | null;
  historical_period: string | null;
  dynasty: string | null;
  kingdom: string | null;
  religion: string | null;
  occupation: string[] | null;
  categories: string[] | null;
  birth_year: number | null;
  death_year: number | null;
  birth_text: string | null;
  death_text: string | null;
  active_start_year: number | null;
  active_end_year: number | null;
  century: string | null;
  birthplace: string | null;
  death_place: string | null;
  region: string | null;
  present_state: string | null;
  present_country: string | null;
  short_description: string | null;
  famous_for: string | null;
  biography: string | null;
  achievements: string[] | null;
  notable_works: string[] | null;
  notable_titles: string[] | null;
  father: string | null;
  mother: string | null;
  spouse: string[] | null;
  children: string[] | null;
  teacher: string[] | null;
  students: string[] | null;
  predecessor: string | null;
  successor: string | null;
  contemporaries: string[] | null;
  related_people: string[] | null;
  related_events: string[] | null;
  related_places: string[] | null;
  related_books: string[] | null;
  related_monuments: string[] | null;
  related_dynasties: string[] | null;
  related_kingdoms: string[] | null;
  wikipedia_url: string | null;
  britannica_url: string | null;
  official_sources: string[] | null;
  references: string[] | null;
  citations: string[] | null;
  search_aliases: string[] | null;
  meta_description: string | null;
  verified: boolean | null;
  featured: boolean | null;
  is_historical: boolean | null;
  era_id: string | null;
  primary_dynasty_id: string | null;
  date_precision?: string | null;
  birth_approximate?: boolean | null;
  death_approximate?: boolean | null;
  confidence?: string | null;
  source_count?: number | null;
  editorial_review_notes?: string | null;
  image_url: string | null;
  thumbnail_url: string | null;
  status: PublicationStatus;
}

export type PersonalitySummaryRow = Pick<
  PersonalityRow,
  | 'id'
  | 'slug'
  | 'name'
  | 'alternate_names'
  | 'title'
  | 'role'
  | 'era'
  | 'era_id'
  | 'primary_dynasty_id'
  | 'region'
  | 'is_historical'
  | 'legacy'
  | 'short_description'
  | 'famous_for'
  | 'historical_period'
  | 'dynasty'
  | 'occupation'
  | 'categories'
  | 'birth_year'
  | 'death_year'
  | 'birth_text'
  | 'death_text'
  | 'century'
  | 'date_precision'
  | 'active_start_year'
  | 'active_end_year'
  | 'verified'
  | 'featured'
  | 'image_url'
  | 'thumbnail_url'
>;

export interface PersonalityRelationshipRow {
  source_id: string;
  target_id: string;
  relationship_type:
    | 'parent'
    | 'child'
    | 'spouse'
    | 'teacher'
    | 'student'
    | 'predecessor'
    | 'successor'
    | 'contemporary';
  notes: string | null;
}

export interface PersonalityDynastyRow {
  personality_id: string;
  dynasty_id: string;
  role: string | null;
}

export interface EventRow {
  id: string;
  slug: string | null;
  title: string;
  year: number | null;
  end_year: number | null;
  date_precision: string | null;
  date_display: string | null;
  is_approximate: boolean | null;
  category: string;
  event_type: string | null;
  civilization_id: string | null;
  era_id: string | null;
  dynasty_id: string | null;
  confidence: string;
  summary: string;
  reading_time_min: number | null;
  location: string | null;
  image_url: string | null;
  featured: boolean | null;
  status: PublicationStatus;
  editorial_note: string | null;
  article_body: ArticleBody | null;
  ripple_stages: RippleStage[] | null;
  connected_entities: ConnectedEntity[] | null;
  interesting_facts: string[] | null;
}

export type PlaceType =
  | 'capital'
  | 'archaeological_site'
  | 'monument'
  | 'university'
  | 'battlefield'
  | 'port'
  | 'sacred_site';

export interface PlaceRow {
  id: string;
  slug: string;
  name: string;
  alternate_names: string[] | null;
  place_type: PlaceType;
  region: string;
  present_state: string | null;
  present_country: string;
  latitude: number | null;
  longitude: number | null;
  coordinates_verified: boolean;
  period: string | null;
  start_year: number | null;
  end_year: number | null;
  description: string;
  historical_significance: string | null;
  era_id: string | null;
  civilization_id: string | null;
  image_url: string | null;
  featured: boolean;
  status: PublicationStatus;
}

export interface EvidenceSourceRow {
  id: string;
  event_id: string | null;
  entity_type: string | null;
  entity_id: string | null;
  evidence_type: string;
  description: string | null;
  source_title: string | null;
  author_or_institution: string | null;
  publication_info: string | null;
  url: string | null;
  section_reference: string | null;
  editorial_note: string | null;
  confidence: string | null;
}

export interface CollectionRow {
  id: string;
  slug: string | null;
  title: string;
  description: string | null;
  theme: string | null;
  era_range: string | null;
  image_url: string | null;
  event_ids: string[] | null;
  personality_ids: string[] | null;
  dynasty_ids: string[] | null;
  featured: boolean | null;
  status: PublicationStatus;
}

export interface ArchiveStats {
  events: number;
  personalities: number;
  dynasties: number;
  civilizations: number;
  places: number;
  eras: number;
}

export type TimelineEntityKind = 'event' | 'personality' | 'dynasty';

export interface TimelineItem {
  id: string;
  entityId: string;
  slug: string;
  kind: TimelineEntityKind;
  title: string;
  subtitle: string;
  summary: string;
  startYear: number;
  endYear: number | null;
  activeStartYear?: number | null;
  activeEndYear?: number | null;
  isApproximate: boolean;
  dateLabel: string;
  category: string;
  tags?: string[];
  eraId: string | null;
  civilizationId: string | null;
  dynastyId: string | null;
  confidence?: string;
  route: string;
}

export interface Database {
  public: {
    Tables: {
      eras: { Row: EraRow };
      civilizations: { Row: CivilizationRow };
      dynasties: { Row: DynastyRow };
      personalities: { Row: PersonalityRow };
      events: { Row: EventRow };
      places: { Row: PlaceRow };
      evidence_sources: { Row: EvidenceSourceRow };
      collections: { Row: CollectionRow };
    };
  };
}
