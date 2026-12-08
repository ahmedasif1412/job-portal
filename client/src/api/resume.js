const BASE_URL = `${import.meta.env.VITE_API_URL}/api/resume`;

export const getMyResume = async () => {
  const token = localStorage.getItem("token");

  const response = await fetch(`${BASE_URL}/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }

  return data;
};

export const uploadResumeFile = async (file) => {
  const token = localStorage.getItem("token");

  // the file is sent as form data
  // (do not set Content-Type here, the browser sets it by itself)
  const formData = new FormData();
  formData.append("resume", file);

  const response = await fetch(BASE_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }

  return data;
};

export const deleteMyResume = async () => {
  const token = localStorage.getItem("token");

  const response = await fetch(BASE_URL, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }

  return data;
};
