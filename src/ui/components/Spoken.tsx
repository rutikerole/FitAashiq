/**
 * Text shown one way and read out another: "kg/haath" on screen, "kg per hand" to a screen
 * reader. When the two are the same it is plain text.
 */
export function Spoken({ shown, spoken }: { shown: string; spoken: string }) {
  if (shown === spoken) return <>{shown}</>
  return (
    <>
      <span aria-hidden="true">{shown}</span>
      <span className="visually-hidden">{spoken}</span>
    </>
  )
}
