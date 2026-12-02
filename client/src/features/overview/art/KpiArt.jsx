import ApprovalsArt from "./ApprovalsArt.jsx";
import FailedArt from "./FailedArt.jsx";
import RateArt from "./RateArt.jsx";
import VolumeArt from "./VolumeArt.jsx";
import { ART } from "./artLook.js";

const PIECES = { volume: VolumeArt, rate: RateArt, failed: FailedArt, approvals: ApprovalsArt };

/** One lazy chunk for the four corner pictures. `kind` picks one; extra props (like `rate`) go through. */
export default function KpiArt({ kind, theme, ...rest }) {
    const Piece = PIECES[kind];
    return Piece ? <Piece width={ART.w} height={ART.h} theme={theme} {...rest} /> : null;
}
