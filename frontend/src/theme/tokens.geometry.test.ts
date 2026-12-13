import { describe, expect, it } from 'vitest';

import chassisSrc from '../components/Chassis/Chassis.tsx?raw';
import deaPanelSrc from '../components/DeaPanel/DeaPanel.tsx?raw';
import pacerPanelSrc from '../components/PacerPanel/PacerPanel.tsx?raw';
import statusBarSrc from '../components/StatusBar/StatusBar.tsx?raw';
import { layout } from './tokens';
import instructorPageSrc from '../pages/InstructorPage.tsx?raw';

const SOURCES: Record<string, string> = {
  'Chassis.tsx': chassisSrc,
  'StatusBar.tsx': statusBarSrc,
  'DeaPanel.tsx': deaPanelSrc,
  'PacerPanel.tsx': pacerPanelSrc,
  'InstructorPage.tsx': instructorPageSrc,
};

describe('tokens geométricos (app-shell/ui-chassis)', () => {
  it('expone los tokens de layout requeridos', () => {
    expect(layout.instructorFormMaxWidth).toBe(520);
    expect(layout.instructorLinkMaxWidth).toBe(260);
    expect(layout.speakerStripHeight).toBe(18);
    expect(layout.pacerValueMinWidth).toBe(80);
    expect(layout.deaSliderWidth).toBe(120);
    expect(layout.statusBarMinHeight).toBe(36);
  });

  it('no quedan literales absolutos de esas dimensiones en los componentes objetivo', () => {
    const cases: Array<{ file: string; forbidden: string }> = [
      { file: 'InstructorPage.tsx', forbidden: 'maxWidth: 520' },
      { file: 'Chassis.tsx', forbidden: 'maxWidth: 260' },
      { file: 'Chassis.tsx', forbidden: 'height: 18' },
      { file: 'PacerPanel.tsx', forbidden: 'minWidth: 80' },
      { file: 'DeaPanel.tsx', forbidden: 'width: 120' },
      { file: 'StatusBar.tsx', forbidden: 'minHeight: 36' },
    ];
    for (const { file, forbidden } of cases) {
      expect(SOURCES[file], `${file} no debe contener "${forbidden}"`).not.toContain(forbidden);
    }
  });
});
