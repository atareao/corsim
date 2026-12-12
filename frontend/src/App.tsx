import { ConfigProvider } from 'antd';
import { Route, Routes } from 'react-router-dom';

import { InstructorPage } from './pages/InstructorPage';
import { MonitorPage } from './pages/MonitorPage';
import { colors, typography } from './theme/tokens';

export function App() {
  return (
    <ConfigProvider
      theme={{
        token: {
          colorBgLayout: colors.screenBackground,
          colorText: colors.textPrimary,
          fontFamily: typography.fontFamily,
        },
      }}
    >
      <Routes>
        <Route path="/" element={<MonitorPage />} />
        <Route path="/instructor" element={<InstructorPage />} />
      </Routes>
    </ConfigProvider>
  );
}
