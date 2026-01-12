const mongoose = require('mongoose');


const addressSchema = new mongoose.Schema({
    street: String,
    city: String,
    state: String,
    zipCode: String,
    country: String,
    isDefault: { type: Boolean, default: false }
  });

const userSchema = new mongoose.Schema({
    username: {
       type: String, 
       required: true,
        unique: true 
      },
    email: { 
      type: String, 
      required: true, 
      unique: true 
    },
    password: { 
      type: String, 
      required: true,
      select: false
    },
    role: { 
      type: String, 
      enum: ['user', 'admin'], 
      default: 'user' 
    },
    fullName: {
      firstName: { 
        type: String , 
        required: true 
      },
      lastName: { 
        type: String ,
        required: true
      }
    },
    addresses: [
        addressSchema
      ],
    
    
}, { timestamps: true });

const userModel = mongoose.model('user', userSchema);
module.exports = userModel;