export interface CalendarStop {
  stopName: string;
  stop_lat?: number;
  stop_lon?: number;
}

export interface CalendarRoute {
  routeId: string;
  routeName: string;
  routeShortName: string;
  routeLongName: string;
  routeColor: string;
  routeTextColor: string;
  departureTime?: string;
  arrivalTime?: string;
  transfers?: CalendarTransfer[];
}

export interface CalendarTransfer {
  transferStop: {
    stopId: string;
    stopName: string;
    stopLat: number;
    stopLon: number;
  };
  nextRoute: CalendarRoute;
}

export interface RouteCalendarInput {
  originStop: CalendarStop;
  destinationStop: CalendarStop;
  routes: CalendarRoute[];
  selectedDateTime: string;
}
