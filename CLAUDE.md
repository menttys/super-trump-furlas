# Claude Code Rules

See [AGENTS.md](AGENTS.md) for the stack, commands, Pear/worker contracts and boundaries.

## Where files go

All app files (screens, components, etc.) live inside `src/`.

| What                | Where             |
| ------------------- | ----------------- |
| Screen component    | `src/screens/`    |
| Shared UI component | `src/components/` |
| Custom hook         | `src/hooks/`      |
| Form component      | `src/forms/`      |
| Utility function    | `src/utils/`      |
| Navigation          | `src/navigation/` |
| Theme and styling   | `src/styles/`     |

## Styling

Import `StyleSheet` from `react-native-unistyles`, never from `react-native`. Take colors, spacing and type values from the theme in `src/styles/theme.ts` instead of hardcoding them.

## Navigation

```
src/navigation/
  routes.ts            — route name enums, one per navigator
  types/navigation.ts  — typed param lists, one per navigator
  SimpleStack.tsx    — one file per navigator
```

Route names are enums. Never use string literals for a route name.

```ts
// src/navigation/routes.ts
export enum RootRoutes {
  SCREEN_ONE = 'Screen one',
  SCREEN_TWO = 'Screen two'
}

export enum TabRoutes {
  TAB_ONE = 'Tab one',
  TAB_TWO = 'Tab two'
}
```

Each navigator has a param list keyed by its enum.

```ts
// src/navigation/types/navigation.ts
import { SettingsRoutes } from '../routes'

export type SettingsStackParamList = {
  [SettingsRoutes.NAME_OF_THE_SCREEN]: undefined
}
```

To add a screen: create it in `src/screens/`, add its route to the enum in `routes.ts`, add its params to the param list, then register it in the navigator.
