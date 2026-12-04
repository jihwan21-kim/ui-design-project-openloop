export const schools = [
  'Columbia College',
  'Barnard College',
  'School of General Studies',
  'Fu Foundation School of Engineering and Applied Science',
  'Graduate School of Arts and Sciences',
  'Graduate School of Architecture, Planning and Preservation',
  'School of the Arts',
  'Columbia Business School',
  'Columbia Climate School',
  'Columbia Journalism School',
  'Columbia Law School',
  'College of Dental Medicine',
  'School of International and Public Affairs',
  'School of Nursing',
  'Vagelos College of Physicians and Surgeons',
  'School of Professional Studies',
  'Mailman School of Public Health',
  'School of Social Work',
];

export const degrees = ['Bachelor', 'Master', 'PhD'];

export const statuses = ['International student', 'Transfer student'];

export const interests = [
  'Studying',
  'Walk between classes',
  'Lunch',
  'Coffee',
  'Library',
  'Campus errands',
];

export const emptyProfile = {
  displayName: '',
  bio: '',
  school: '',
  photo: '',
  degree: '',
  statuses: [],
  interests: [],
  visibility: {
    degree: true,
    statuses: true,
    interests: true,
  },
};

export function readProfile(data = {}) {
  return {
    ...emptyProfile,
    ...data,
    visibility: { ...emptyProfile.visibility, ...data.visibility },
  };
}

export function publicProfile(profile) {
  const result = {
    displayName: profile.displayName,
    bio: profile.bio,
    school: profile.school,
    photo: profile.photo,
  };

  for (const field of ['degree', 'statuses', 'interests']) {
    if (profile.visibility[field]) result[field] = profile[field];
  }

  return result;
}

// Store a small square thumbnail so this prototype only needs Firestore.
export async function makeThumbnail(file) {
  const url = URL.createObjectURL(file);

  try {
    const image = new Image();
    image.src = url;
    await image.decode();

    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 192;

    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, 192, 192);
    context.drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      192,
      192
    );

    return canvas.toDataURL('image/jpeg', 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}
