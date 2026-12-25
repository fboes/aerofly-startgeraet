import { type BrowserWindow, dialog, type IpcMain, type IpcMainInvokeEvent, nativeTheme } from "electron";
import { AeroflyFlightService } from "../../core/services/AeroflyFlightService.js";
import { AppState } from "../renderer/AppState.js";
import type { AircraftWebComponentState } from "../web-components/form/AircraftWebComponent.js";
import type { FuelPayloadWebComponentState } from "../web-components/form/FuelPayloadWebComponent.js";
import type { WindWebComponentState } from "../web-components/form/WindWebComponent.js";
import type { TimeAndDateWebComponentState } from "../web-components/form/TimeAndDateWebComponent.js";
import type { TemperatureWebComponentState } from "../web-components/form/TemperatureWebComponent.js";
import type { VisibilityWebComponentState } from "../web-components/form/VisibilityWebComponent.js";
import type { CloudsWebComponentState } from "../web-components/form/CloudsWebComponent.js";
import type { ImportSimBriefWebComponentState } from "../web-components/form/ImportSimBriefWebComponent.js";
import {
    createNotificationErrorPayload,
    createNotificationPayload,
    type NotificationEventPayload,
} from "../renderer/notificationEventHandler.js";
import type { SettingsWebComponentState } from "../web-components/form/SettingsWebComponent.js";
import { AeroflyMcfToImportFileConverter } from "../../core/converter/other/AeroflyMcfToImportFileConverter.js";
import { IMPORT_FILE_EXTENSIONS, IMPORT_FILE_TYPES } from "../../core/io/importFlightplan.js";
import { AeroflyFlightToAeroflyCustomMissionsTmcConverter } from "../../core/converter/aerofly-flight/AeroflyFlightToAeroflyCustomMissionsTmcConverter.js";
import path from "node:path";
import { flightPlanShortString } from "../../core/formatter/AeroflyFlightFormatter.js";
import type { MetarInputWebComponentState } from "../web-components/form/MetarInputWebComponent.js";
import type { ImportWebComponentPayload } from "../web-components/form/ImportWebComponent.js";
import type { FlightPlanChooserWebComponentState } from "../web-components/form/FlightPlanChooserWebComponent.js";
import { AeroflyMainConfigReaderError } from "../../core/io/AeroflyMainConfigReader.js";
import { AeroflyFlightToMetarConverter } from "../../core/converter/aerofly-flight/AeroflyFlightToMetarConverter.js";
import type { GithubReleaseApiPayload } from "../../core/services/UpdateCheckService.js";
import { EXPORT_FILE_EXTENSIONS } from "../../core/io/exportFlightplan.js";
import type { FlightplanWebComponentState } from "../web-components/form/FlightplanWebComponent.js";
import { CONFIG_ELECTRON } from "../io/ConfigElectron.js";
import { fmt } from "../../core/formatter/format.js";
import {
    executeMissionGenerator,
    getMissionGeneratorManifest,
    restoreMissionGeneratorValues,
    storeMissionGeneratorValues,
} from "../../mission-generator/MissionGenerator.js";
import type { MissionGeneratorManifest } from "../../mission-generator/MissionGenerator.type.js";
import { ammendManifestDescription } from "../../mission-generator/util/recommendedAircraft.js";
import type { CruiseWebComponentState } from "../web-components/form/CruiseWebComponent.js";

export class AeroflyFlightServiceHandler {
    private readonly service: AeroflyFlightService;
    private readonly metar: AeroflyFlightToMetarConverter;
    private writeTimer: ReturnType<typeof setTimeout> | null = null;

    /**
     * The delay in milliseconds before writing the main.mcf file after a state update. Set to -1 to disable auto-writing.
     */
    private writeDelay = 2_000;
    private isMissingMainMcf = false;

    constructor(
        protected ipcMain: IpcMain,
        protected win: BrowserWindow,
    ) {
        this.writeDelay = CONFIG_ELECTRON.autoSaveDelaySeconds * 1000;
        this.service = new AeroflyFlightService(CONFIG_ELECTRON);
        this.metar = new AeroflyFlightToMetarConverter();
        this.loadMainMcf();
        this.registerHandlers();
        nativeTheme.themeSource = CONFIG_ELECTRON.theme;
    }

    loadMainMcf() {
        try {
            this.service.readMainMcf();
            this.isMissingMainMcf = false;
        } catch (e) {
            if (e instanceof AeroflyMainConfigReaderError) {
                this.isMissingMainMcf = true;
            } else {
                throw e;
            }
        }
    }

    writeMainMcf(): void {
        try {
            this.service.writeMainMcf();
            this.isMissingMainMcf = false;
        } catch (e) {
            if (e instanceof AeroflyMainConfigReaderError) {
                this.isMissingMainMcf = true;
            } else {
                throw e;
            }
        }
    }

    registerHandlers() {
        this.ipcMain.handle("config:set", (event: IpcMainInvokeEvent, config: SettingsWebComponentState) => {
            this.service.config.mainMcfDirectory = config.mainMcfFilePath;
            this.service.config.aeroflyApplicationDirectory = config.aeroflyApplicationDirectory;
            this.service.config.theme = config.theme;
            nativeTheme.themeSource = config.theme;
            this.service.config.fontSizePercent = config.fontSizePercent;
            this.service.config.syncSimBriefOnStartup = config.syncSimBriefOnStartup;
            this.service.config.syncTimeOnStartup = config.syncTimeOnStartup;
            this.service.config.syncMetarOnStartup = config.syncMetarOnStartup;
            this.sendStateUpdate();
        });

        this.ipcMain.handle("aircraft:set", (event: IpcMainInvokeEvent, aircraft: AircraftWebComponentState) => {
            this.service.setAircraft(aircraft.aircraftName, aircraft.aircraftPaintscheme);
            this.sendStateUpdate();
        });

        this.ipcMain.handle("cruise:set", (event: IpcMainInvokeEvent, aircraft: CruiseWebComponentState) => {
            this.service.setCruise(aircraft.cruiseAltitude_ft, aircraft.cruiseSpeed_kts);
            this.sendStateUpdate();
        });

        this.ipcMain.handle(
            "fuel-payload:set",
            (event: IpcMainInvokeEvent, fuelPayload: FuelPayloadWebComponentState) => {
                this.service.setFuelAndPayload(fuelPayload.fuelMass, fuelPayload.payloadMass);
                this.sendStateUpdate();
            },
        );

        this.ipcMain.handle("wind:set", (event: IpcMainInvokeEvent, wind: WindWebComponentState) => {
            this.service.setWind(wind.directionInDegree, wind.speed_kts, wind.gust_kts);
            this.sendStateUpdate();
        });

        this.ipcMain.handle("date-time:set", (event: IpcMainInvokeEvent, dateTime: TimeAndDateWebComponentState) => {
            this.service.setTimeAndDate(`${dateTime.utcDate}T${dateTime.utcTime}Z`);
            this.sendStateUpdate();
        });

        this.ipcMain.handle("date-time:set:now", () => {
            this.service.setTimeAndDate("now");
            this.sendStateUpdate();
        });

        this.ipcMain.handle(
            "temperature:set",
            (event: IpcMainInvokeEvent, temperature: TemperatureWebComponentState) => {
                this.service.setTemperature(temperature.temperatureCelsius);
                this.sendStateUpdate();
            },
        );

        this.ipcMain.handle("visibility:set", (event: IpcMainInvokeEvent, visibility: VisibilityWebComponentState) => {
            this.service.setVisibilityM(visibility.visibilityMeters);
            this.sendStateUpdate();
        });

        this.ipcMain.handle("clouds:set", (event: IpcMainInvokeEvent, clouds: CloudsWebComponentState) => {
            this.service.setClouds(
                clouds.clouds.map((cloud) => ({
                    base_feet_agl: cloud.baseFt,
                    cloud_coverage: cloud.coverageEighths / 8, // convert oktas to 0-1
                })),
            );
            this.sendStateUpdate();
        });

        this.ipcMain.handle("metar:set", (event: IpcMainInvokeEvent, metar: MetarInputWebComponentState) => {
            this.service.setWeatherFromMETAR(metar.metar);
            this.sendStateUpdate();
        });

        this.ipcMain.handle("config:choose-main-mcf-path", this.chooseMainMcfPath);
        this.ipcMain.handle("config:choose-aerofly-application-directory", this.chooseAeroflyApplicationDirectory);
        this.ipcMain.handle("flightplan:set", this.setFlightplan);
        this.ipcMain.handle("flightplan:import-simbrief", this.importSimbrief);
        this.ipcMain.handle("flightplan:store-simbrief-settings", this.storeSimbriefSettings);
        this.ipcMain.handle("flightplan:import-file", this.openDialogAndImportFile);
        this.ipcMain.handle(
            "flightplan:import-flightplan-index",
            async (event: IpcMainInvokeEvent, payload: FlightPlanChooserWebComponentState) => {
                try {
                    await this.service.importFlightplanFromFile(payload.filepath, payload.flightPlanIndex);
                    this.sendStateUpdate();
                } catch (error) {
                    return createNotificationErrorPayload(error);
                }

                this.service.config.importDirectory = path.dirname(payload.filepath);

                return createNotificationPayload("Successfully imported file", "success");
            },
        );
        this.ipcMain.handle("flightplan:export-file", this.exportFile);
        this.ipcMain.handle("geojson:get", this.getGeoJson);
        this.ipcMain.handle("metar:fetch", this.fetchMetar);
        this.ipcMain.handle(
            "update:get-information",
            async (): Promise<NotificationEventPayload<GithubReleaseApiPayload | null>> => {
                const update = await this.service.getUpdateInformation();
                return createNotificationPayload<GithubReleaseApiPayload | null>(
                    update !== null ? fmt(`Update {{ tag_name }} available`, { tag_name: update.tag_name }) : "",
                    "info",
                    update,
                );
            },
        );

        this.ipcMain.handle("mission-generator:get-manifest", this.getMissionGeneratorManifest);
        this.ipcMain.handle("mission-generator:execute", this.executeMissionGenerator);
    }

    private chooseMainMcfPath = async (
        event: IpcMainInvokeEvent,
        payload: SettingsWebComponentState,
    ): Promise<NotificationEventPayload<undefined>> => {
        const result = await dialog.showOpenDialog(this.win, {
            title: "Select Aerofly Main Configuration File",
            defaultPath:
                payload.mainMcfFilePath ||
                (this.service.config.mainMcfDirectory ?? this.service.config.importDirectory),
            properties: ["openFile"],
            filters: [
                {
                    name: AeroflyMcfToImportFileConverter.fileName,
                    extensions: [AeroflyMcfToImportFileConverter.fileExtension],
                },
            ],
        });

        if (result.canceled) {
            return createNotificationPayload("");
        }

        try {
            const filepath = result.filePaths[0];
            if (!filepath) {
                return createNotificationPayload("No file selected", "error");
            }
            this.service.config.mainMcfDirectory = path.dirname(filepath);
            this.sendStateUpdate();
        } catch (error) {
            return createNotificationErrorPayload(error);
        }

        return createNotificationPayload("Successfully located main.mcf file", "success");
    };

    private chooseAeroflyApplicationDirectory = async (
        event: IpcMainInvokeEvent,
        payload: SettingsWebComponentState,
    ): Promise<NotificationEventPayload<undefined>> => {
        const result = await dialog.showOpenDialog(this.win, {
            title: "Select Aerofly Application Directory",
            defaultPath: payload.aeroflyApplicationDirectory || this.service.config.aeroflyApplicationDirectory || "",
            properties: ["openDirectory"],
        });

        if (result.canceled) {
            return createNotificationPayload("");
        }

        try {
            const filepath = result.filePaths[0];
            if (!filepath) {
                return createNotificationPayload("No directory selected", "error");
            }
            this.service.config.aeroflyApplicationDirectory = filepath;
            this.sendStateUpdate();
        } catch (error) {
            return createNotificationErrorPayload(error);
        }

        return createNotificationPayload("Successfully set application directory", "success");
    };

    private setFlightplan = async (
        event: IpcMainInvokeEvent,
        flightplan: FlightplanWebComponentState,
    ): Promise<NotificationEventPayload<undefined>> => {
        try {
            this.service.setQuickFlightplan(flightplan.origin, flightplan.destination);
            this.sendStateUpdate();
        } catch (error) {
            return createNotificationErrorPayload(error);
        }

        return createNotificationPayload("Flightplan set", "success");
    };

    private importSimbrief = async (
        event: IpcMainInvokeEvent,
        simBrief: ImportSimBriefWebComponentState,
    ): Promise<NotificationEventPayload<undefined>> => {
        try {
            this.storeSimbriefSettings(event, simBrief);
            await this.service.importFlightplanFromSimBrief(
                simBrief.simBriefUserName,
                simBrief.useSimBriefWeather,
                simBrief.keepSimBriefTocTod,
            );
            this.sendStateUpdate();
        } catch (error) {
            return createNotificationErrorPayload(error);
        }

        return createNotificationPayload("Successfully imported flightplan from SimBrief", "success");
    };

    private storeSimbriefSettings = async (event: IpcMainInvokeEvent, simBrief: ImportSimBriefWebComponentState) => {
        this.service.config.simBriefUserName = simBrief.simBriefUserName;
        this.service.config.useSimBriefWeather = simBrief.useSimBriefWeather;
        this.service.config.keepSimBriefTocTod = simBrief.keepSimBriefTocTod;
    };

    private openDialogAndImportFile = async (): Promise<
        NotificationEventPayload<ImportWebComponentPayload | undefined>
    > => {
        const result = await dialog.showOpenDialog(this.win, {
            title: "Select Flight Plan File",
            defaultPath: this.service.config.importDirectory,
            properties: ["openFile"],
            filters: [
                {
                    name: "All supported file types",
                    extensions: IMPORT_FILE_TYPES,
                },
                ...IMPORT_FILE_EXTENSIONS.map((c) => ({
                    name: c.name,
                    extensions: [c.extension],
                })),
            ],
        });

        if (result.canceled) {
            return createNotificationPayload("");
        }

        const filepath = result.filePaths[0];
        if (!filepath) {
            return createNotificationPayload("No file selected", "error");
        }

        return this.importFlightplanFromFile(filepath);
    };

    async importFlightplanFromFile(
        filepath: string,
        initial: boolean = false,
    ): Promise<NotificationEventPayload<ImportWebComponentPayload | undefined>> {
        try {
            const flightplans = await this.service.getImportableFlightplans(filepath);
            if (flightplans.length > 1) {
                return createNotificationPayload<ImportWebComponentPayload>(
                    "Multiple flightplans found in file. Please select the desired flightplan in the app.",
                    "info",
                    {
                        flightplans,
                        filepath,
                    },
                );
            }

            await this.service.importFlightplanFromFile(filepath);
            this.sendStateUpdate(initial);
        } catch (error) {
            return createNotificationErrorPayload(error);
        }

        this.service.config.importDirectory = path.dirname(filepath);

        return createNotificationPayload("Successfully imported file", "success");
    }

    private exportFile = async (): Promise<NotificationEventPayload<undefined>> => {
        const result = await dialog.showSaveDialog(this.win, {
            title: "Select Flight Plan File",
            defaultPath: path.join(
                this.service.config.exportDirectory,
                `flight-${flightPlanShortString(this.service.getAeroflyFlight())}.${AeroflyFlightToAeroflyCustomMissionsTmcConverter.fileExtension}`,
            ),
            filters: [
                ...EXPORT_FILE_EXTENSIONS.map((c) => ({
                    name: c.name,
                    extensions: [c.extension],
                })),
            ],
        });

        if (result.canceled) {
            return createNotificationPayload("");
        }

        try {
            await this.service.exportFlightplanToFile(result.filePath);
            this.sendStateUpdate();
        } catch (error) {
            return createNotificationErrorPayload(error);
        }

        this.service.config.exportDirectory = path.dirname(result.filePath);

        return createNotificationPayload("Successfully exported file", "success");
    };

    private getGeoJson = async (): Promise<NotificationEventPayload<string>> => {
        return createNotificationPayload(
            "Successfully generated GeoJSON",
            "success",
            await this.service.exportFlightplanToString("geojson"),
        );
    };

    private fetchMetar = async (
        event: IpcMainInvokeEvent,
        args: { icao: string },
    ): Promise<NotificationEventPayload<undefined>> => {
        try {
            await this.service.setWeatherViaApi(args.icao);
            this.sendStateUpdate();
        } catch (error) {
            return createNotificationErrorPayload(error);
        }

        return createNotificationPayload("Successfully fetched METAR / TAF", "success");
    };

    private getMetar(): string {
        return this.metar.convert(this.service.getAeroflyFlight());
    }

    private getMissionGeneratorManifest = (
        event: IpcMainInvokeEvent,
        generatorName: string,
    ): MissionGeneratorManifest => {
        const savedValues = restoreMissionGeneratorValues(this.service.config, generatorName);
        const manifest = getMissionGeneratorManifest(generatorName, savedValues);

        return ammendManifestDescription(manifest, this.service.getAircraftData());
    };

    /**
     * Invoke mission generator and return a notification payload indicating success or failure.
     */
    private executeMissionGenerator = async (
        event: IpcMainInvokeEvent,
        args: {
            generatorName: string;
            generatorPayload: Record<string, unknown>;
        },
    ) => {
        try {
            const success = await executeMissionGenerator(this.service, args.generatorName, args.generatorPayload);
            if (success) {
                storeMissionGeneratorValues(this.service.config, args.generatorName, args.generatorPayload);
                this.sendStateUpdate();
                return createNotificationPayload(
                    `Mission generator ${args.generatorName} executed successfully`,
                    "success",
                );
            } else {
                return createNotificationPayload(
                    "Mission generator failed and did not update the flight plan. Please check your input.",
                    "error",
                );
            }
        } catch (error) {
            return createNotificationPayload(
                `Mission generator ${args.generatorName} failed: ${error instanceof Error ? error.message : String(error)}`,
                "error",
            );
        }
    };

    onClose() {
        this.writeMainMcf();
    }

    sendStateUpdate(intial = false) {
        const state = new AppState(
            this.service.getAeroflyFlight(),
            this.service.getAircraftData(),
            this.service.getMaxRemainingPayload(),
            this.getMetar(),
            this.isMissingMainMcf,
            this.service.config,
        );
        this.win.webContents.send("state:update", state);
        if (!intial) {
            this.startDebouncedWriteFile();
        }
    }

    /**
     * Queues writing to main.mcf
     * @todo This does not handle concurrent, long running writes
     */
    startDebouncedWriteFile(): void {
        if (this.writeDelay < 0) {
            return;
        }

        if (this.writeTimer !== null) {
            clearTimeout(this.writeTimer);
        }

        this.writeTimer = setTimeout(() => {
            this.writeTimer = null;
            try {
                this.writeMainMcf();
            } catch (err) {
                console.error("Failed to write main.mcf", err);
            }
        }, this.writeDelay);
    }
}
