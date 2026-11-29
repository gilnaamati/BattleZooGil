m = argument0

with m
{

image_angle += t_speed 

if t_speed < t_accel_speed && t_speed > t_accel_speed
{
t_speed = 0;
}
else
{
t_speed = t_speed * t_drag;
}
if t_speed > t_max_speed
{
t_speed = t_max_speed;
}
if t_speed < t_max_speed * -1 
{
t_speed = t_max_speed * -1;
}

if abs(speed) < min_speed
{
speed = 0;
}
else
{
speed = speed*drag;
}

if speed > max_speed
{
speed = max_speed;
}
if speed < max_speed * -1
{
speed = max_speed * -1;
}
    


}