export const PRES_STATES = {
  INTRO: 'INTRO',
  OVERVIEW: 'OVERVIEW',
  DRIVER_SEQUENCE: 'DRIVER_SEQUENCE',
  STUDENT_SEQUENCE: 'STUDENT_SEQUENCE',
  ADMIN_OVERVIEW: 'ADMIN_OVERVIEW',
  FINALE: 'FINALE',
};

export const BUS_STATES = {
  IDLE: 'IDLE',
  DOOR_OPENING: 'DOOR_OPENING',
  DRIVER_ENTERING: 'DRIVER_ENTERING',
  DRIVER_SEATED: 'DRIVER_SEATED',
  TRIP_STARTING: 'TRIP_STARTING',
  MOVING: 'MOVING',
  APPROACHING_STOP: 'APPROACHING_STOP',
  STOPPED: 'STOPPED',
  STUDENT_BOARDING: 'STUDENT_BOARDING',
  DOOR_CLOSING: 'DOOR_CLOSING',
};

export class StateMachine {
  constructor(onChange) {
    this.presState = PRES_STATES.OVERVIEW;
    this.busState = BUS_STATES.IDLE;
    this.isPaused = false;
    this.isBlueprint = false;
    this.selectedRole = null;
    this.onChange = onChange;
  }

  setState(patch) {
    Object.assign(this, patch);
    if (this.onChange) this.onChange(this.snapshot());
  }

  snapshot() {
    return {
      presState: this.presState,
      busState: this.busState,
      isPaused: this.isPaused,
      isBlueprint: this.isBlueprint,
      selectedRole: this.selectedRole,
    };
  }
}
