export type ApiSuccessResponse<TData> = {
  success: true;
  message: string;
  data: TData;
};

export type ApiErrorResponse<TData = null> = {
  success: false;
  message: string;
  data: TData;
};
