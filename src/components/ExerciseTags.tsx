import { useState } from 'react';
import { Linking } from 'react-native';
import { sources } from '../content';
import type { Exercise } from '../training/plan';
import { Back, Small } from './ui';

/** Evidence tag with the plain reason and its source. */
export function ExerciseTags({ ex }: { ex: Exercise }) {
  const [open, setOpen] = useState(false);
  const source = sources[ex.source];
  return (
    <>
      <Back label={`Evidence: ${ex.evidenceTag} ${open ? '▾' : '▸'}`} onPress={() => setOpen(!open)} />
      {open && (
        <>
          <Small>{ex.evidenceNote}</Small>
          <Back label={source.title} onPress={() => Linking.openURL(source.url)} />
        </>
      )}
    </>
  );
}
