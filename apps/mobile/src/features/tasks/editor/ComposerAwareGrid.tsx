import { Fragment } from 'react';
import Sortable, { type SortableGridProps } from 'react-native-sortables';
import { useTaskComposer } from './task-composer-context';

/** Sortable grids cache item positions. Use normal flow while an editor can
 * change height, then restore dragging once the editor has closed. */
export function ComposerAwareGrid<Item>(props: SortableGridProps<Item>) {
  const composer = useTaskComposer();
  if (composer?.activeId) {
    return props.data.map((item, index) => (
      <Fragment key={props.keyExtractor?.(item) ?? String(index)}>
        {props.renderItem({ item, index })}
      </Fragment>
    ));
  }
  return <Sortable.Grid {...props} />;
}
