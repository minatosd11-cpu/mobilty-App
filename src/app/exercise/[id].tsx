import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Figure, useClock } from '../../anim/Figure';
import { tempoText, type View as CameraView } from '../../anim/rig';
import { ExerciseTags } from '../../components/ExerciseTags';
import { Back, Body, Button, Chip, Panel, Row, Screen, Small, useAccent } from '../../components/ui';
import { animations, exercise, formRules } from '../../content';
import safety from '../../content/safety.json';
import { doseText } from '../../training/plan';

/** Exercise card: animation, cues, mistakes, dose, easier and harder version, evidence. */
export default function ExerciseCard() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ex = exercise(id);
  const a = animations[ex.animationId];
  const accent = useAccent();
  const [view, setView] = useState<CameraView>(a.start ?? 'side');
  const [slow, setSlow] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [time] = useClock(true, slow ? 0.5 : 1);

  return (
    <Screen title={ex.name} bare>
      <Back onPress={() => router.back()} />
      <Panel title={ex.name}>
        <Row wrap>
          <Chip label="Side" selected={view === 'side'} onPress={() => setView('side')} />
          <Chip label={a.view2 === 'front' ? 'Front' : 'Top'} selected={view === a.view2} onPress={() => setView(a.view2)} />
          <Chip label="0.5x" selected={slow} onPress={() => setSlow(!slow)} />
          <Chip label="Mistake" selected={wrong} onPress={() => setWrong(!wrong)} />
        </Row>
        <Figure animation={a} time={time} view={view} wrong={wrong} accent={accent} />
        <Body>{doseText({ ...ex.dose, perSide: !!ex.dose.perSide })}</Body>
        <Small>Tempo: {tempoText(a)}</Small>
        <Small>Works: {ex.muscles.join(', ')}</Small>
        {formRules[ex.id] && <Button kind="secondary" label="Camera form check" onPress={() => router.push(`/form?id=${ex.id}`)} />}
        {ex.equipment.length > 0 && <Small>You need: {ex.equipment.join(', ')}</Small>}
      </Panel>
      <Panel title="How to do it">
        {ex.cues.map((c) => (
          <Body key={c}>• {c}</Body>
        ))}
        <Body bold>Common mistakes</Body>
        {ex.commonMistakes.map((c) => (
          <Body key={c} tone="danger">
            • {c}
          </Body>
        ))}
      </Panel>
      <Panel title="Easier and harder">
        <Body>Easier: {ex.regression.text}</Body>
        {ex.regression.id && <Button kind="secondary" label={exercise(ex.regression.id).name} onPress={() => router.push(`/exercise/${ex.regression.id}`)} />}
        <Body>Harder: {ex.progression.text}</Body>
        {ex.progression.id && <Button kind="secondary" label={exercise(ex.progression.id).name} onPress={() => router.push(`/exercise/${ex.progression.id}`)} />}
      </Panel>
      <Panel title="Safety and evidence">
        <Body tone="warn">Skip this if: {ex.contraindications.join('; ')}</Body>
        <Small>{safety.painRule}</Small>
        <ExerciseTags ex={ex} />
      </Panel>
    </Screen>
  );
}
