/** The name of a class as written in the code. Accents are allowed, because the class names the robot. */
export const CLASS_NAME = '[\\p{L}_$][\\p{L}\\p{N}_$]*';

/** A class name as people read it: "TrovaoAzul2" becomes "Trovao Azul 2". */
export function readableName(className: string): string {
  return className
    .replace(/_+/g, ' ')
    .replace(/(\p{Ll})(?=[\p{Lu}\p{N}])/gu, '$1 ')
    .replace(/(\p{Lu})(?=\p{Lu}\p{Ll})/gu, '$1 ')
    .trim();
}
