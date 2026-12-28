enum LogColour {
  Red = 91,
  Yellow = 93
}

export function error(message: string) {
  print(message, LogColour.Red);
}

export function warning(message: string) {
  print(message, LogColour.Yellow);
}

function print(message: string, colour: LogColour) {
  console.log(`[${colour}m[ForestForge] ${message}[0m`);
}
