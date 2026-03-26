const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const ffmpeg = require('fluent-ffmpeg');

const app = express();

// 📁 Serve frontend + thumbnails
app.use(express.static('.'));
app.use('/uploads', express.static('uploads'));

// 📤 Upload config
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, file.originalname);
  }
});

const upload = multer({ storage });

// 🏠 Home
app.get('/', (req, res) => {
  res.send('Mini YouTube Backend Running 🚀');
});

// 📤 Upload route + thumbnail generation
app.post('/upload', upload.single('video'), (req, res) => {
  const videoPath = path.join(__dirname, 'uploads', req.file.filename);

  // 🎬 Generate thumbnail
  ffmpeg(videoPath)
    .on('end', () => {
      console.log('✅ Thumbnail generated');
    })
    .on('error', (err) => {
      console.log('❌ FFmpeg Error:', err);
    })
    .screenshots({
      count: 1,
      folder: 'uploads',
      filename: req.file.filename + '.jpg'
    });

  res.send({
    message: 'Video uploaded successfully',
    file: req.file.filename
  });
});

// 🎥 Video streaming route
app.get('/video/:name', (req, res) => {
  const videoPath = path.join(__dirname, 'uploads', req.params.name);

  if (!fs.existsSync(videoPath)) {
    return res.status(404).send('Video not found');
  }

  const stat = fs.statSync(videoPath);
  const fileSize = stat.size;
  const range = req.headers.range;

  if (range) {
    const parts = range.replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

    const chunkSize = (end - start) + 1;
    const file = fs.createReadStream(videoPath, { start, end });

    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': 'video/mp4'
    });

    file.pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': 'video/mp4'
    });

    fs.createReadStream(videoPath).pipe(res);
  }
});

// 📂 Get video list (ONLY .mp4 files)
app.get('/videos', (req, res) => {
  const folderPath = path.join(__dirname, 'uploads');

  fs.readdir(folderPath, (err, files) => {
    if (err) {
      return res.status(500).send('Error reading files');
    }

    const videoFiles = files
      .filter(file => file.endsWith('.mp4'))
      .map(file => ({ name: file }));

    res.send(videoFiles);
  });
});

// 🚀 Start server
app.listen(3000, () => {
  console.log('🔥 Server running on http://localhost:3000');
});
