import type { AeroflyFlight } from "@fboes/aerofly-custom-missions";
import * as AeroflyFlightHelper from "../../core/util/AeroflyFlightHelper.js";
import * as AeroflyFlightFormatter from "../../core/formatter/AeroflyFlightFormatter.js";
import { RoutePlanService, type RoutePlanServiceLeg } from "../../core/services/RoutePlanService.js";
import type { AeroflyAircraft } from "@fboes/aerofly-data/data/aircraft-liveries.json";
import { SkyVectorUrl } from "../../core/data/SkyVectorUrl.js";
import type { Config } from "../../core/io/Config.js";
import type { AeroflylightCategoryUs, AeroflylightCategoryIcao } from "../../core/util/AeroflyFlightHelper.js";
import { ErrorDetail } from "../../core/util/ErrorFormatted.js";

export class AppState {
    readonly dateTime: {
        utc: {
            date: string;
            time: string;
            timeZoneOffset_h: number;
        };
        local: {
            date: string;
            time: string;
            timeZoneOffset_h: number;
            sunPositionString: AeroflyFlightFormatter.AeroflyFlightformatterSunPositionExtended;
            sunPositionElevation_deg: number;
        };
    };

    readonly route: {
        routeString: string;
        routeLegs: RoutePlanServiceLeg[];
        routeUrl: string;
        departureAirport: string;
        departureAirportCode: string;
        departureAirportUrl: string;
        destinationAirport: string;
        destinationAirportCode: string;
        destinationAirportUrl: string;
        distance_nm: number;
        cruiseAltitude_ft: number;
        cruiseSpeed_kts: number;
        flightTime: {
            hours: number;
            minutes: number;
        };
    };

    readonly clouds: {
        height_ft: number;
        density: number;
    }[];

    readonly flightCategory: {
        us: AeroflylightCategoryUs;
        icao: AeroflylightCategoryIcao;
    };

    readonly config: ReturnType<Config["toJSON"]>;

    constructor(
        public readonly aeroflyFlight: AeroflyFlight,
        public readonly aircraftData: AeroflyAircraft | undefined,
        public readonly getMaxRemainingPayload_kg: number,
        public readonly metar: string | null,
        public readonly isMissingMainMcf: boolean,
        config: Config,
    ) {
        this.aeroflyFlight = aeroflyFlight;
        this.dateTime = this.getDateTime();
        this.route = this.getRoute();
        this.clouds = this.getClouds();
        this.flightCategory = this.getFlightCategory();
        this.config = config.toJSON();
    }

    protected getDateTime() {
        const localTime = AeroflyFlightHelper.getLocalTimeAndDate(this.aeroflyFlight);
        const timeZoneOffset_h = AeroflyFlightHelper.getLocalTimeZoneOffset(this.aeroflyFlight);
        const sunPositionElevation_deg = AeroflyFlightHelper.getSunPosition(this.aeroflyFlight).elevation;
        const sunPositionString = AeroflyFlightFormatter.sunPositionNameExtendedFromElevation(sunPositionElevation_deg);

        return {
            utc: {
                ...this.formatDateTime(this.aeroflyFlight.timeUtc.time),
                timeZoneOffset_h: 0,
            },
            local: {
                ...this.formatDateTime(localTime),
                timeZoneOffset_h,
                sunPositionString,
                sunPositionElevation_deg,
            },
        };
    }

    protected formatDateTime(dateIn: Date): { date: string; time: string } {
        const [date, time] = dateIn.toISOString().split("T");
        if (!date || !time) {
            throw new ErrorDetail(`Invalid date`, dateIn.toISOString());
        }
        return { date, time: time.substring(0, 5) };
    }

    protected getRoute() {
        const cruiseAltitude_ft = this.aeroflyFlight.navigation.cruiseAltitude_ft;
        const cruiseSpeed_kts = this.aeroflyFlight.navigation._cruiseSpeed_kts ?? 0;
        const routeString = AeroflyFlightFormatter.waypointsString(this.aeroflyFlight, 3);

        const route = new RoutePlanService(this.aeroflyFlight);
        const routeLegs = route.getRouteLegs(cruiseSpeed_kts);
        const routeTotal = route.getRouteFromLegs(routeLegs);
        const flightTime = {
            hours: Math.floor(routeTotal.estimatedTimeEnrouteTotal_min / 60),
            minutes: Math.round(routeTotal.estimatedTimeEnrouteTotal_min % 60),
        };

        const departureAirportCode = AeroflyFlightFormatter.originIdentifierString(this.aeroflyFlight);
        const destinationAirportCode = AeroflyFlightFormatter.destinationIdentifierString(this.aeroflyFlight);

        const skyVector = new SkyVectorUrl(this.aeroflyFlight);

        return {
            routeString,
            routeLegs,
            routeUrl: skyVector.getRouteURL().toString(),
            distance_nm: routeTotal.distanceTotal_nm,
            flightTime,
            departureAirport: AeroflyFlightFormatter.airportNameString(departureAirportCode),
            departureAirportCode,
            departureAirportUrl: skyVector.getOriginURL().toString(),
            destinationAirport: AeroflyFlightFormatter.airportNameString(destinationAirportCode),
            destinationAirportCode,
            destinationAirportUrl: skyVector.getDestinationURL().toString(),
            cruiseAltitude_ft,
            cruiseSpeed_kts,
        };
    }

    protected getFlightCategory() {
        return {
            us: AeroflyFlightHelper.getUsFlightCategory(this.aeroflyFlight),
            icao: AeroflyFlightHelper.getIcaoFlightCategory(this.aeroflyFlight),
        };
    }

    protected getClouds() {
        return this.aeroflyFlight.clouds.map((cloud) => ({
            height_ft: cloud.height_ft,
            density: cloud.density,
        }));
    }
}
