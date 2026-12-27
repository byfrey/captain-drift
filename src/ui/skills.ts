import type { Skill } from '../engine';

/** good/bad: what more of it does. tip: the button during a flight. yes/less: what he answers. */
export const SKILLS: Record<
  Skill,
  { name: string; good: string; bad: string; tip: string; yes: string; less: string }
> = {
  dodge: {
    name: 'Dodging',
    good: 'Loses far fewer lives.',
    bad: 'Shoots less and scores less.',
    tip: 'Dodge more',
    yes: 'I watch the rocks.',
    less: 'I worry less about rocks.',
  },
  hunt: {
    name: 'Attacking',
    good: 'Goes for targets, more points.',
    bad: 'Gets hit more often.',
    tip: 'Attack more',
    yes: 'I go after them.',
    less: 'I stay back a bit.',
  },
  space: {
    name: 'Off the edge',
    good: 'Keeps room to escape.',
    bad: 'Watches the rocks less.',
    tip: 'Stay off the edge',
    yes: 'I keep to the middle.',
    less: 'I use the whole field.',
  },
  calm: {
    name: 'Calm hands',
    good: 'Flies smoothly.',
    bad: 'Reacts late when it gets tight.',
    tip: 'Fly calmer',
    yes: 'Slow and steady.',
    less: 'I move around more.',
  },
  collect: {
    name: 'Collecting',
    good: 'Fetches repairs and rerolls.',
    bad: 'Flies into danger for them.',
    tip: 'Fetch repairs',
    yes: 'I pick them up.',
    less: 'I leave them alone.',
  },
  aim: {
    name: 'Aiming',
    good: 'More shots hit.',
    bad: 'Watches the rocks less.',
    tip: 'Aim better',
    yes: 'I take my time.',
    less: "I don't need a perfect shot.",
  },
  trigger: {
    name: 'Firing',
    good: 'Shoots from far away.',
    bad: 'More shots miss.',
    tip: 'Shoot sooner',
    yes: 'I open fire earlier.',
    less: 'I wait until I am close.',
  },
};
