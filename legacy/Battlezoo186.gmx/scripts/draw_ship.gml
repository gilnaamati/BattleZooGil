m = argument0
with m

{
    var my_color = c_white;
    if team = 1
    {
        my_color = c_aqua;
    }
        else if team = 2
    {
        my_color = global.red;
    }
    draw_set_color(my_color);
    
    var a = image_angle;
    var l = 20 + 30 ;
    var s = 10 + 15 ;
    
    var l = 1; //model_ratio;
    var s = 1; //(1-model_ratio);
    
    if image_angle > 360
    {
        image_angle -= 360;
    }
    else if image_angle < 0
    {
        image_angle += 360;
    }
    
    if image_angle > 90 && image_angle < 270
    {
        s = -1
    }

    draw_sprite_ext(my_sprite,team-1,x,y,l,s,a,c_white,1);  
 
}

draw_set_color(c_white);