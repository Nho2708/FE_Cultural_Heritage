import { createContext, useContext } from 'react';

/** Đổi đường dẫn tệp trong kho (`/files/...`) thành địa chỉ mở được; mỗi ứng dụng gắn theo máy chủ API của mình. Mặc định giữ nguyên. */
export const ResourceUrlContext = createContext<(url: string) => string>((url) => url);

export function useResourceUrl(): (url: string) => string {
  return useContext(ResourceUrlContext);
}
