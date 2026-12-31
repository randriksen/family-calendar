export interface Person {
  id: string;
  name: string;
  color: string;
  display_order: number;
  photo_url?: string | null;
}

export interface CalendarSource {
  id: string;
  person_id: string | null;
  person_ids: string[];
  name: string;
  type: 'ical_url' | 'ical_file';
  url?: string | null;
  file_path?: string | null;
  color?: string | null;
  last_fetched_at?: string | null;
  sync_interval_minutes: number;
}

export interface CalendarEvent {
  id: string;
  ical_uid?: string | null;
  source_id: string;
  person_id: string;
  title: string;
  start_date: string;
  end_date?: string | null;
  all_day: number;
  location?: string | null;
  description?: string | null;
}

export interface EventOverride {
  source_id: string;
  ical_uid: string;
  person_id: string;
}

export interface Settings {
  locale: string;
  refresh_interval_minutes: string;
  app_name: string;
  default_view: string;
  date_format: string;
  display_timezone: string;
  rolling_days: string;
  weather_place?: string;
  weather_lat?: string;
  weather_lon?: string;
  ha_url?: string;
  ha_token_set?: string;  // the token itself never reaches the browser
  frame_locations?: string; // JSON { personId: Home Assistant entity id }
  frame_people?: string; // JSON { personId: 'icons' | 'hidden' }, see framePersonModes
}

export interface Display {
  id: string;
  name: string;
  slug: string;
  views: string[];
  rotation_interval_seconds: number;
  created_at: string;
}

export type ViewType = 'month' | 'week' | 'rolling' | 'compare' | 'agenda' | 'day' | 'schedule';

export interface DateRange {
  start: Date;
  end: Date;
}

export interface CalendarCell {
  date: Date;
  events: CalendarEvent[];
  isToday: boolean;
  isCurrentMonth: boolean;
}

export interface GridRow {
  date: Date;
  weekNumber: number;
  dayName: string;
  isToday: boolean;
  isCurrentMonth: boolean;
  cells: { [personId: string]: CalendarEvent[] };
}

export type Locale = 'en' | 'no';

export interface LocaleData {
  app: {
    name: string;
    loading: string;
    error: string;
  };
  nav: {
    calendar: string;
    settings: string;
    today: string;
    prev: string;
    next: string;
    all: string;
  };
  views: {
    month: string;
    week: string;
    rolling: string;
    compare: string;
    agenda: string;
    day: string;
    schedule: string;
    dayplan: string;
  };
  calendar: {
    weekNumber: string;
    noEvents: string;
    atHome: string;
    away: string;
    holiday: string;
    allDay: string;
    multiDay: string;
    continues: string;
    showFor: string;
  };
  days: {
    monday: string;
    tuesday: string;
    wednesday: string;
    thursday: string;
    friday: string;
    saturday: string;
    sunday: string;
    short: {
      monday: string;
      tuesday: string;
      wednesday: string;
      thursday: string;
      friday: string;
      saturday: string;
      sunday: string;
    };
  };
  months: {
    january: string;
    february: string;
    march: string;
    april: string;
    may: string;
    june: string;
    july: string;
    august: string;
    september: string;
    october: string;
    november: string;
    december: string;
  };
  settings: {
    title: string;
    tabs: {
      people: string;
      calendars: string;
      display: string;
      about: string;
      screens: string;
    };
    people: {
      title: string;
      addPerson: string;
      name: string;
      color: string;
      order: string;
      edit: string;
      delete: string;
      save: string;
      cancel: string;
      confirmDelete: string;
      moveUp: string;
      moveDown: string;
    };
    calendars: {
      title: string;
      addSource: string;
      sourceName: string;
      person: string;
      assignPeople: string;
      type: string;
      url: string;
      file: string;
      sourceColor: string;
      editColor: string;
      usePersonColor: string;
      lastFetched: string;
      never: string;
      refresh: string;
      delete: string;
      confirmDelete: string;
      icalUrl: string;
      icalFile: string;
      dropzone: string;
      uploading: string;
      assignEvents: string;
      saveAssignments: string;
      savedAssignments: string;
      allPeople: string;
      noEventsToAssign: string;
      syncFirst: string;
      loadingEvents: string;
      syncInterval: string;
    };
    display: {
      title: string;
      appName: string;
      locale: string;
      refreshInterval: string;
      defaultView: string;
      dateFormat: string;
      timezone: string;
      rollingDays: string;
      weatherPlace: string;
      weatherHint: string;
      weatherSearch: string;
      weatherSearchPlaceholder: string;
      weatherNone: string;
      weatherRemove: string;
      weatherNoResults: string;
      framePeople: string;
      framePeopleHint: string;
      frameModeColumn: string;
      frameModeIcons: string;
      frameModeHidden: string;
      haTitle: string;
      haUrl: string;
      haToken: string;
      haTokenSaved: string;
      haTokenRemove: string;
      haHint: string;
      haEntity: string;
      haEntityNone: string;
      haOk: string;
      haFail: string;
      save: string;
      saved: string;
    };
    about: {
      title: string;
      version: string;
      description: string;
    };
    screens: {
      title: string;
      addScreen: string;
      noScreens: string;
      name: string;
      slug: string;
      url: string;
      copyUrl: string;
      copied: string;
      currentView: string;
      rotation: string;
      rotationInterval: string;
      delete: string;
      confirmDelete: string;
      save: string;
      cancel: string;
    };
  };
  agenda: {
    today: string;
    tomorrow: string;
    noUpcoming: string;
    filterByPerson: string;
    all: string;
  };
}
