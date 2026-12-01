import { Paragraph } from '@amsterdam/design-system-react';

import { IS_PRODUCTION } from '../../../universal/config/env.ts';
import { Datalist, type DatalistProps } from '../Datalist/Datalist.tsx';
import styles from './TestDataList.module.scss';

export function TestDataList(props: DatalistProps) {
  if (IS_PRODUCTION) {
    return null;
  }

  return (
    <div className={styles.TestDataList}>
      <Paragraph className="ams-mb-m">
        Deze gegevens worden niet op productie getoond. Deze gegevens worden
        getoond om het testen eenvoudiger te maken.
      </Paragraph>
      <Datalist {...props} rowVariant="horizontal" />
    </div>
  );
}
