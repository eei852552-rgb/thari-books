import "./LibraryMascot.css";

/** Decorative 3D mascot only. Kept separate so a real assistant can be connected later. */
export default function LibraryMascot() {
  return (
    <div className="thari-mascot" aria-hidden="true">
      <div className="thari-mascot-glow" />
      <div className="thari-mascot-orbit thari-mascot-orbit-one" />
      <div className="thari-mascot-orbit thari-mascot-orbit-two" />
      <div className="thari-mascot-robot">
        <div className="thari-mascot-antenna"><i /></div>
        <div className="thari-mascot-ear thari-mascot-ear-left" />
        <div className="thari-mascot-ear thari-mascot-ear-right" />
        <div className="thari-mascot-head">
          <div className="thari-mascot-face">
            <span className="thari-mascot-eye thari-mascot-eye-left" />
            <span className="thari-mascot-eye thari-mascot-eye-right" />
            <span className="thari-mascot-smile" />
          </div>
          <div className="thari-mascot-cheek thari-mascot-cheek-left" />
          <div className="thari-mascot-cheek thari-mascot-cheek-right" />
        </div>
        <div className="thari-mascot-neck" />
        <div className="thari-mascot-body">
          <div className="thari-mascot-core"><span /></div>
          <div className="thari-mascot-body-light" />
        </div>
        <div className="thari-mascot-arm thari-mascot-arm-left" />
        <div className="thari-mascot-arm thari-mascot-arm-right" />
        <div className="thari-mascot-foot thari-mascot-foot-left" />
        <div className="thari-mascot-foot thari-mascot-foot-right" />
      </div>
      <div className="thari-mascot-shadow" />
      <div className="thari-mascot-label"><span /> NEXORA BOT <small>DISPLAY MODE</small></div>
    </div>
  );
}
