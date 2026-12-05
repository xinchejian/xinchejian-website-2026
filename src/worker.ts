// EmDashWorker is the entrypoint EmDash expects when it has to invalidate the
// Workers Cache from a Cron Trigger, which is how scheduled publishing purges
// its pages. The room and bridge classes are re-exported alongside it; they are
// inert while co-editing is off.
export {
	EmDashWorker as default,
	EmDashRoom,
	EmDashRoomSite,
	PluginBridge,
} from "@emdash-cms/cloudflare/worker";
