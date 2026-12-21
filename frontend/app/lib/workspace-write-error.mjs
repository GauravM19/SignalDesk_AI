/** A dispatched mutation was not confirmed; inspect a new snapshot before writing again. */
export class UnconfirmedWorkspaceWrite extends Error {
  constructor(message){super(message);this.name='UnconfirmedWorkspaceWrite';}
}
